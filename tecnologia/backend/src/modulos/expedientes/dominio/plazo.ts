/** RF10: plazo legal en días hábiles (lunes a viernes): 10 para emisión y revalidación, 5 para el duplicado. Lógica pura. */
export const PLAZO_DIAS_HABILES = 10;

export function diasHabilesEntre(inicio: Date, fin: Date): number {
  const desde = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), inicio.getUTCDate()));
  const hasta = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth(), fin.getUTCDate()));
  let dias = 0;
  for (const d = new Date(desde); d < hasta; d.setUTCDate(d.getUTCDate() + 1)) {
    const dia = d.getUTCDay();
    if (dia !== 0 && dia !== 6) dias++;
  }
  return dias;
}

export interface EstadoPlazo {
  diasPlazo: number;
  diasTranscurridos: number;
  diasRestantes: number;
  vencido: boolean;
  porcentaje: number;
}

export function calcularPlazo(inicio: Date, hoy: Date, diasPlazo = PLAZO_DIAS_HABILES): EstadoPlazo {
  const transcurridos = diasHabilesEntre(inicio, hoy);
  return {
    diasPlazo,
    diasTranscurridos: transcurridos,
    diasRestantes: Math.max(0, diasPlazo - transcurridos),
    vencido: transcurridos > diasPlazo,
    porcentaje: Math.min(100, Math.round((transcurridos / diasPlazo) * 100)),
  };
}
