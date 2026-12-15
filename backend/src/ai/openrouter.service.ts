import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Thin, mockable wrapper around the OpenRouter chat-completions API.
 * OpenAI-compatible: POST https://openrouter.ai/api/v1/chat/completions
 * with `Authorization: Bearer <key>`. Free models use the `:free` suffix,
 * e.g. `meta-llama/llama-3.3-70b-instruct:free` (configurable via
 * OPENROUTER_MODEL). The key is read from the environment and never
 * returned to clients. Tests mock global fetch — no real key is needed.
 */
@Injectable()
export class OpenRouterService {
  private readonly logger = new Logger(OpenRouterService.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('OPENROUTER_API_KEY'));
  }

  async generateText(prompt: string): Promise<string> {
    const apiKey = this.config.get<string>('OPENROUTER_API_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'AI features are not configured on the server (missing OPENROUTER_API_KEY)',
      );
    }
    const model =
      this.config.get<string>('OPENROUTER_MODEL') ||
      'meta-llama/llama-3.3-70b-instruct:free';
    const timeoutMs = Number(
      this.config.get<string>('OPENROUTER_TIMEOUT_MS') ??
        this.config.get<string>('AI_TIMEOUT_MS') ??
        20000,
    );

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'X-Title': 'CRM Sales App',
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.4,
        }),
        signal: controller.signal,
      });
    } catch (err) {
      const timedOut = err instanceof Error && err.name === 'AbortError';
      this.logger.warn(
        `OpenRouter request failed: ${timedOut ? 'timeout' : 'network error'}`,
      );
      throw new BadGatewayException(
        timedOut
          ? 'The AI service took too long to respond. Please try again.'
          : 'The AI service could not be reached. Please try again.',
      );
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      // Do not forward provider error bodies (they may echo request details).
      this.logger.warn(`OpenRouter responded with HTTP ${response.status}`);
      throw new BadGatewayException(
        'The AI service returned an error. Please try again later.',
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new BadGatewayException('The AI service returned an unreadable response.');
    }
    const text = extractText(payload);
    if (!text) {
      throw new BadGatewayException(
        'The AI service returned an empty response. Please try again.',
      );
    }
    return text;
  }
}

function extractText(payload: unknown): string {
  const choices = (payload as { choices?: unknown[] })?.choices;
  if (!Array.isArray(choices) || choices.length === 0) return '';
  const content = (choices[0] as { message?: { content?: unknown } })?.message
    ?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        typeof part === 'string'
          ? part
          : ((part as { text?: string })?.text ?? ''),
      )
      .join('')
      .trim();
  }
  return '';
}
