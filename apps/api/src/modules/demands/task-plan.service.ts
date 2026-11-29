import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DemandsRepository } from './demands.repository.js';

export interface NvidiaTask {
  title: string;
  description: string;
  order: number;
  dependsOn: string[];
}

interface NvidiaChoice {
  message: {
    content: string;
  };
}

interface NvidiaResponse {
  choices: NvidiaChoice[];
}

@Injectable()
export class TaskPlanService {
  private readonly logger = new Logger(TaskPlanService.name);
  private readonly nvidiaApiUrl =
    'https://integrate.api.nvidia.com/v1/chat/completions';

  constructor(
    private readonly demandsRepository: DemandsRepository,
    private readonly configService: ConfigService,
  ) {}

  async generatePlan(demandId: string) {
    // 1. Busca a demanda
    const demand = await this.demandsRepository.findDemandById(demandId);
    if (!demand) {
      throw new NotFoundException('Demanda não encontrada.');
    }

    // 2. Valida se a demanda está em Draft
    if (demand.status !== 'Draft') {
      throw new BadRequestException(
        'Não é possível gerar um plano de tarefas: a demanda não está em status Draft.',
      );
    }

    // 3. Valida campos obrigatórios preenchidos
    if (!demand.title || !demand.description) {
      throw new BadRequestException(
        'São necessárias informações adicionais: título e descrição da demanda são obrigatórios.',
      );
    }

    // 4. Chama a IA NVIDIA para gerar tarefas e dependências
    let tasks: NvidiaTask[];
    try {
      const apiKey = this.configService.get<string>('NVIDIA_API_KEY');
      const response = await fetch(this.nvidiaApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
          messages: [
            {
              role: 'user',
              content: `Gere um plano de tarefas para a demanda: "${demand.title}". Descrição: ${demand.description}. Retorne JSON com lista de tarefas (title, description, order) e dependências (dependsOn, por título da tarefa predecessora).`,
            },
          ],
          temperature: 0.2,
          max_tokens: 1000,
        }),
      });

      if (!response.ok) {
        this.logger.error(
          `NVIDIA API retornou status ${response.status}`,
        );
        throw new BadRequestException(
          'Não foi possível gerar o plano de tarefas. São necessárias informações adicionais.',
        );
      }

      const body = (await response.json()) as NvidiaResponse;
      if (!body.choices?.[0]?.message?.content) {
        throw new BadRequestException(
          'Não foi possível gerar o plano de tarefas. São necessárias informações adicionais.',
        );
      }

      const parsed = JSON.parse(body.choices[0].message.content) as {
        tasks: NvidiaTask[];
      };
      tasks = parsed.tasks;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.error(`Falha ao chamar a IA NVIDIA: ${error}`);
      throw new BadRequestException(
        'Não foi possível gerar o plano de tarefas. São necessárias informações adicionais.',
      );
    }

    // 5. Valida que a IA retornou pelo menos uma tarefa
    if (!tasks || tasks.length === 0) {
      throw new BadRequestException(
        'Não foi possível gerar o plano de tarefas. São necessárias informações adicionais.',
      );
    }

    // 6. Persiste plano, tarefas e dependências em transação, e muda a demanda
    return this.demandsRepository.createTaskPlanAndTasks(
      demandId,
      tasks.map((t) => ({
        title: t.title,
        description: t.description,
        order: t.order,
        dependsOnTitles: t.dependsOn,
      })),
    );
  }
}
