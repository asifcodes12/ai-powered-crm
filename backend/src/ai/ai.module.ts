import { Module } from '@nestjs/common';
import { LeadsModule } from '../leads/leads.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiProviderService } from './ai-provider.service';
import { GeminiService } from './gemini.service';
import { OpenRouterService } from './openrouter.service';

@Module({
  imports: [LeadsModule],
  controllers: [AiController],
  providers: [AiService, AiProviderService, GeminiService, OpenRouterService],
  exports: [AiProviderService, GeminiService, OpenRouterService],
})
export class AiModule {}
