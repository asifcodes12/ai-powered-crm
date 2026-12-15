import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Thin, mockable wrapper around the Gemini REST API (generateContent).
 * The API key is read from the environment and never returned to clients.
 * Tests mock this service (or global fetch) — no real key is needed.
 */
@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('GEMINI_API_KEY'));
  }

  async generateText(prompt: string): Promise<string> {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'AI features are not configured on the server (missing GEMINI_API_KEY)',
      );
    }
    const model = this.config.get<string>('GEMINI_MODEL') || 'gemini-2.5-flash';
    const timeoutMs = Number(
      this.config.get<string>('GEMINI_TIMEOUT_MS') ??
        this.config.get<string>('AI_TIMEOUT_MS') ??
        15000,
    );
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4 },
        }),
        signal: controller.signal,
      });
    } catch (err) {
      const timedOut = err instanceof Error && err.name === 'AbortError';
      this.logger.warn(`Gemini request failed: ${timedOut ? 'timeout' : 'network error'}`);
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
      this.logger.warn(`Gemini responded with HTTP ${response.status}`);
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
      throw new BadGatewayException('The AI service returned an empty response. Please try again.');
    }
    return text;
  }
}

function extractText(payload: unknown): string {
  const candidates = (payload as { candidates?: unknown[] })?.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return '';
  const parts = (candidates[0] as { content?: { parts?: { text?: string }[] } })?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((p) => p?.text ?? '')
    .join('')
    .trim();
}
