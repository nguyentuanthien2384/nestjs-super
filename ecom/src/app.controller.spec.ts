import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should be defined and AppService should return "Hello World!"', () => {
      expect(appController).toBeDefined();
      const appService = new AppService();
      expect(appService.getHello()).toBe('Hello World!');
    });
  });
});
