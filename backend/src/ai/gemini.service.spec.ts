import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { GeminiService } from './gemini.service';

function makeService(env: Record<string, string | undefined>) {
  const config = { get: jest.fn((key: string) => env[key]) };
  return new GeminiService(config as never);
}

const okResponse = (text: string) => ({
  ok: true,
  status: 200,
  json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }),
});

describe('GeminiService (fetch mocked, no real key)', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('fails gracefully with 503 when GEMINI_API_KEY is not configured', async () => {
    const service = makeService({});
    await expect(service.generateText('hi')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('calls the Gemini REST endpoint with the key in a header and returns text', async () => {
    const fetchMock = jest.fn().mockResolvedValue(okResponse('Summary text'));
    global.fetch = fetchMock as never;
    const service = makeService({ GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-test' });
    await expect(service.generateText('prompt')).resolves.toBe('Summary text');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('models/gemini-test:generateContent');
    expect(url).not.toContain('test-key'); // key never in the URL
    expect(init.headers['x-goog-api-key']).toBe('test-key');
  });

  it('maps provider HTTP errors to a graceful 502 without leaking details', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: { message: 'internal provider detail' } }),
    }) as never;
    const service = makeService({ GEMINI_API_KEY: 'test-key' });
    const err = (await service.generateText('prompt').catch((e: Error) => e)) as Error;
    expect(err).toBeInstanceOf(BadGatewayException);
    expect(err.message).not.toContain('internal provider detail');
    expect(err.message).not.toContain('test-key');
  });

  it('maps empty candidate responses to a graceful 502', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ candidates: [] }),
    }) as never;
    const service = makeService({ GEMINI_API_KEY: 'test-key' });
    await expect(service.generateText('prompt')).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('maps network failures to a graceful 502', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('socket hang up')) as never;
    const service = makeService({ GEMINI_API_KEY: 'test-key' });
    await expect(service.generateText('prompt')).rejects.toThrow(/could not be reached/);
  });
});
