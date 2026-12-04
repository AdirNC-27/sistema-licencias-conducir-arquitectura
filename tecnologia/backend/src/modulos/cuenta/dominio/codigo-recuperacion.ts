/** RF28: código de un solo uso para recuperar la contraseña. Se guarda cifrado, vence y admite pocos intentos. */
export const MINUTOS_VIGENCIA = 15;
export const INTENTOS_MAXIMOS = 5;
/** Tiempo mínimo entre dos envíos, para no inundar el correo del postulante. */
export const SEGUNDOS_ENTRE_ENVIOS = 60;

export class CodigoRecuperacion {
  constructor(
    readonly id: number,
    readonly usuarioId: number,
    readonly codigoCifrado: string,
    readonly expiraEn: Date,
    readonly intentos: number,
    readonly usado: boolean,
    readonly creadoEn: Date,
  ) {}

  vigente(ahora: Date): boolean {
    return (
      !this.usado &&
      this.intentos < INTENTOS_MAXIMOS &&
      this.expiraEn.getTime() > ahora.getTime()
    );
  }

  recienEnviado(ahora: Date): boolean {
    return (
      ahora.getTime() - this.creadoEn.getTime() < SEGUNDOS_ENTRE_ENVIOS * 1000
    );
  }
}
