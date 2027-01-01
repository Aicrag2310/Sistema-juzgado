/**
 * Genera la lista de años de forma dinámica a partir del año actual del sistema
 * (ej. en 2027 inicia en 2027, en 2028 inicia automáticamente en 2028, etc.).
 */
export function getDynamicYearOptions(startYear = 2016, includeTodos = true): string[] {
  const currentYear = new Date().getFullYear();
  const years: string[] = includeTodos ? ['TODOS'] : [];
  for (let y = currentYear; y >= startYear; y--) {
    years.push(String(y));
  }
  return years;
}

export function getDynamicYearNumbers(startYear = 2016): number[] {
  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = currentYear; y >= startYear; y--) {
    years.push(y);
  }
  return years;
}
