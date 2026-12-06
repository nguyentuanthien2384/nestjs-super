import { BadRequestException, ParseFileOptions, ParseFilePipe } from '@nestjs/common'
import { unlink } from 'fs/promises'

export class ParseFilePipeWithUnlink extends ParseFilePipe {
  constructor(options?: ParseFileOptions) {
    super(options)
  }

  async transform(files: Array<Express.Multer.File>): Promise<any> {
    if (!Array.isArray(files) || files.length === 0) {
      throw new BadRequestException('No files uploaded')
    }
    return super.transform(files).catch(async (error) => {
      await Promise.all(files.map((file) => unlink(file.path).catch(() => {})))
      throw error
    })
  }
}
