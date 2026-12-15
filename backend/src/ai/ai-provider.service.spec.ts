import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { AiProviderService } from './ai-provider.service';
import { OpenRouterService } from './openrouter.service';

function provider(configured: boolean, impl?: jest.Mock) {
  return {
    isConfigured: jest.fn().mockReturnValue(configured),
    generateText: impl ?? jest.fn().mockResolvedValue('ok'),
  };
}

function makeService(
  env: Record<string, string | undefined>,
  gemini: ReturnType<typeof provider>,
  openrouter: ReturnType<typeof provider>,
) {
  const config = { get: jest.fn((key: string) => env[key]) };
  return new AiProviderService(config as never, gemini as never, openrouter as never);
}

describe('AiProviderService fallback (providers mocked)', () => {
  it('uses Gemini by default and does not call OpenRouter on success', async () => {
    const gemini = provider(true, jest.fn().mockResolvedValue('from gemini'));
    const openrouter = provider(true);
    const service = makeService({}, gemini, openrouter);
    await expect(service.generateText('p')).resolves.toBe('from gemini');
    expect(openrouter.generateText).not.toHaveBeenCalled();
  });

  it('falls back to OpenRouter when Gemini fails (e.g. free quota exhausted)', async () => {
    const gemini = provider(
      true,
      jest.fn().mockRejectedValue(new BadGatewayException('provider error')),
    );
    const openrouter = provider(true, jest.fn().mockResolvedValue('from openrouter'));
    const service = makeService({ AI_PROVIDER: 'gemini' }, gemini, openrouter);
    await expect(service.generateText('p')).resolves.toBe('from openrouter');
  });

  it('uses OpenRouter first when AI_PROVIDER=openrouter, Gemini as fallback', async () => {
    const gemini = provider(true, jest.fn().mockResolvedValue('from gemini'));
    const openrouter = provider(
      true,
      jest.fn().mockRejectedValue(new BadGatewayException('provider error')),
    );
    const service = makeService({ AI_PROVIDER: 'openrouter' }, gemini, openrouter);
    await expect(service.generateText('p')).resolves.toBe('from gemini');
    expect(openrouter.generateText).toHaveBeenCalledTimes(1);
  });

  it('skips a primary with no key and uses the configured provider', async () => {
    const gemini = provider(false);
    const openrouter = provider(true, jest.fn().mockResolvedValue('from openrouter'));
    const service = makeService({}, gemini, openrouter);
    await expect(service.generateText('p')).resolves.toBe('from openrouter');
    expect(gemini.generateText).not.toHaveBeenCalled();
  });

  it('returns a graceful 503 when neither key is configured', async () => {
    const service = makeService({}, provider(false), provider(false));
    await expect(service.generateText('p')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('returns the last graceful error when both providers fail', async () => {
    const gemini = provider(
      true,
      jest.fn().mockRejectedValue(new BadGatewayException('gemini down')),
    );
    const openrouter = provider(
      true,
      jest.fn().mockRejectedValue(new BadGatewayException('openrouter down')),
    );
    const service = makeService({}, gemini, openrouter);
    await expect(service.generateText('p')).rejects.toThrow('openrouter down');
  });
});

describe('OpenRouterService (fetch mocked, no real key)', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  function makeOpenRouter(env: Record<string, string | undefined>) {
    const config = { get: jest.fn((key: string) => env[key]) };
    return new OpenRouterService(config as never);
  }

  it('fails gracefully with 503 when OPENROUTER_API_KEY is not configured', async () => {
    await expect(makeOpenRouter({}).generateText('hi')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(makeOpenRouter({}).isConfigured()).toBe(false);
  });

  it('calls chat completions with Bearer key and the default free model', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: 'Summary text' } }],
      }),
    });
    global.fetch = fetchMock as never;
    const service = makeOpenRouter({ OPENROUTER_API_KEY: 'test-or-key' });
    await expect(service.generateText('prompt')).resolves.toBe('Summary text');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(url).not.toContain('test-or-key');
    expect(init.headers.Authorization).toBe('Bearer test-or-key');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('meta-llama/llama-3.3-70b-instruct:free');
    expect(body.messages).toEqual([{ role: 'user', content: 'prompt' }]);
  });

  it('honours OPENROUTER_MODEL override and maps HTTP errors to 502', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'rate limited detail' } }),
    });
    global.fetch = fetchMock as never;
    const service = makeOpenRouter({
      OPENROUTER_API_KEY: 'test-or-key',
      OPENROUTER_MODEL: 'some/model:free',
    });
    const err = (await service.generateText('p').catch((e: Error) => e)) as Error;
    expect(err).toBeInstanceOf(BadGatewayException);
    expect(err.message).not.toContain('rate limited detail');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe('some/model:free');
  });

  it('maps empty choices and network failures to a graceful 502', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ choices: [] }),
    }) as never;
    await expect(
      makeOpenRouter({ OPENROUTER_API_KEY: 'k' }).generateText('p'),
    ).rejects.toBeInstanceOf(BadGatewayException);

    global.fetch = jest.fn().mockRejectedValue(new Error('socket hang up')) as never;
    await expect(
      makeOpenRouter({ OPENROUTER_API_KEY: 'k' }).generateText('p'),
    ).rejects.toThrow(/could not be reached/);
  });
});
