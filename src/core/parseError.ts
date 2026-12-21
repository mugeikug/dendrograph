export class ParseError extends Error {
  readonly position: number
  /** The same message in English (`message` itself is Japanese). */
  readonly messageEn: string

  constructor(message: string, messageEn: string, position: number) {
    super(message)
    this.name = 'ParseError'
    this.messageEn = messageEn
    this.position = position
  }
}
