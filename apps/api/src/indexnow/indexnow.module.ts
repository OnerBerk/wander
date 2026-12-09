import { Module } from '@nestjs/common';
import { HttpClientModule } from '../http-client/http-client.module';
import { IndexNowService } from './indexnow.service';

@Module({
  imports: [HttpClientModule],
  providers: [IndexNowService],
  exports: [IndexNowService],
})
export class IndexNowModule {}
