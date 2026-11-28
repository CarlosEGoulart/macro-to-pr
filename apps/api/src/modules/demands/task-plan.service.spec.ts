import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TaskPlanService } from './task-plan.service.js';
import { DemandsRepository } from './demands.repository.js';

const mockFindDemandById = vi.fn();
const mockCreateTaskPlanAndTasks = vi.fn();
const mockConfigGet = vi.fn().mockReturnValue('test-nvidia-api-key');

const mockDemandsRepository = {
  findDemandById: mockFindDemandById,
  createTaskPlanAndTasks: mockCreateTaskPlanAndTasks,
} as unknown as DemandsRepository;

const mockConfigService = {
  get: mockConfigGet,
} as unknown as ConfigService;

describe('TaskPlanService', () => {
  let service: TaskPlanService;
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    fetchSpy = vi.spyOn(global, 'fetch');
    mockConfigGet.mockReturnValue('test-nvidia-api-key');
    service = new TaskPlanService(mockDemandsRepository, mockConfigService);
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  describe('generatePlan', () => {
    const demandId = 'demand-1';
    const demand = {
      id: demandId,
      title: 'Implementar login com GitHub',
      description: 'Tela de login com autenticação via OAuth do GitHub.',
      status: 'Draft',
    };

    const nvidiaTasks = [
      {
        title: 'Criar tela de login',
        description: 'Desenvolver o formulário de login com campos de usuário e senha.',
        order: 1,
        dependsOn: [],
      },
      {
        title: 'Configurar OAuth GitHub',
        description: 'Configurar o provedor OAuth do GitHub no backend.',
        order: 2,
        dependsOn: ['Criar tela de login'],
      },
    ];

    const mockNvidiaResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({ tasks: nvidiaTasks }),
            },
          },
        ],
      }),
    } as unknown as Response;

    it('deve gerar plano com tarefas e dependências quando demanda está em Draft', async () => {
      mockFindDemandById.mockResolvedValue(demand);
      fetchSpy.mockResolvedValue(mockNvidiaResponse);
      mockCreateTaskPlanAndTasks.mockResolvedValue({
        plan: { id: 'plan-1', demandId, status: 'Generated' },
        tasks: [
          { id: 'task-1', title: 'Criar tela de login', order: 1, status: 'Pending', dependencies: [] },
          { id: 'task-2', title: 'Configurar OAuth GitHub', order: 2, status: 'Pending', dependencies: [{ dependsOnTaskId: 'task-1' }] },
        ],
      });

      const result = (await service.generatePlan(demandId)) as unknown as {
        plan: { status: string };
        tasks: Array<{ dependencies: Array<{ dependsOnTaskId: string }> }>;
      };

      expect(mockFindDemandById).toHaveBeenCalledWith(demandId);
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('api.nvidia.com'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-nvidia-api-key',
          }),
        }),
      );
      expect(mockCreateTaskPlanAndTasks).toHaveBeenCalled();
      expect(result.plan.status).toBe('Generated');
      expect(result.tasks).toHaveLength(2);
      expect(result.tasks[1].dependencies).toHaveLength(1);
      expect(result.tasks[1].dependencies[0].dependsOnTaskId).toBe('task-1');
    });

    it('deve lançar NotFoundException quando demanda não existe', async () => {
      mockFindDemandById.mockResolvedValue(null);

      await expect(service.generatePlan(demandId)).rejects.toThrow(
        NotFoundException,
      );
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(mockCreateTaskPlanAndTasks).not.toHaveBeenCalled();
    });

    it('deve lançar BadRequestException quando demanda não está em Draft', async () => {
      mockFindDemandById.mockResolvedValue({ ...demand, status: 'AwaitingPlanApproval' });

      await expect(service.generatePlan(demandId)).rejects.toThrow(
        BadRequestException,
      );
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(mockCreateTaskPlanAndTasks).not.toHaveBeenCalled();
    });

    it('deve lançar BadRequestException quando NVIDIA API lança timeout', async () => {
      mockFindDemandById.mockResolvedValue(demand);
      fetchSpy.mockRejectedValue(new Error('Request timeout'));

      await expect(service.generatePlan(demandId)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockCreateTaskPlanAndTasks).not.toHaveBeenCalled();
    });

    it('deve lançar BadRequestException quando NVIDIA API retorna status não-200', async () => {
      mockFindDemandById.mockResolvedValue(demand);
      fetchSpy.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      } as unknown as Response);

      await expect(service.generatePlan(demandId)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockCreateTaskPlanAndTasks).not.toHaveBeenCalled();
    });

    it('deve lançar BadRequestException quando NVIDIA API retorna resposta inválida', async () => {
      mockFindDemandById.mockResolvedValue(demand);
      fetchSpy.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ invalid: 'response' }),
      } as unknown as Response);

      await expect(service.generatePlan(demandId)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockCreateTaskPlanAndTasks).not.toHaveBeenCalled();
    });
  });
});
