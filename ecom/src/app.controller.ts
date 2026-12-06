import { Controller, Get } from '@nestjs/common'
import { SkipThrottle } from '@nestjs/throttler'
import { AppService } from './app.service'
import { IsPublic } from 'src/shared/decorators/auth.decorator'

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  @IsPublic()
  @SkipThrottle()
  health() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    }
  }
}
