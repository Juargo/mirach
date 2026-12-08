import { Bucket } from './bucket';
import { calcularLecturaMes, formatearPesos } from './lectura-mes';
import { ResumenMes } from './resumen-mes';

// Month reading for the home screen (#326). Money-critical (ADR-010): bigint
// only. Default profile: goals 50/30/20.

function resumen(
  totalIngreso: bigint,
  necesidades: bigint,
  deseos: bigint,
  ahorro: bigint,
): ResumenMes {
  return ResumenMes.crear({ totalIngreso, necesidades, deseos, ahorro });
}

describe('formatearPesos', () => {
  it('uses a dot as thousands separator and a leading $', () => {
    expect(formatearPesos(0n)).toBe('$0');
    expect(formatearPesos(999n)).toBe('$999');
    expect(formatearPesos(80_000n)).toBe('$80.000');
    expect(formatearPesos(1_234_567n)).toBe('$1.234.567');
  });
});

describe('calcularLecturaMes', () => {
  describe('sinGastar', () => {
    it('is the income base minus the three blocks', () => {
      const lectura = calcularLecturaMes(
        resumen(1_000_000n, 500_000n, 300_000n, 140_000n),
        0n,
      );
      expect(lectura.sinGastar).toBe(60_000n);
    });

    it('is 0 when the blocks add up to more than the income', () => {
      const lectura = calcularLecturaMes(
        resumen(1_000_000n, 500_000n, 380_000n, 200_000n),
        0n,
      );
      expect(lectura.sinGastar).toBe(0n);
    });

    it('is null, with no phrase, when the month has no income', () => {
      const lectura = calcularLecturaMes(resumen(0n, 10_000n, 0n, 0n), 5_000n);
      expect(lectura.sinGastar).toBeNull();
      expect(lectura.frase).toBeNull();
    });
  });

  describe('frase', () => {
    it('says the month is within every goal when the month is Bien', () => {
      const { frase } = calcularLecturaMes(
        resumen(1_000_000n, 500_000n, 300_000n, 200_000n),
        40_000n,
      );
      expect(frase).toEqual({
        texto: 'Vas dentro de lo que te propusiste en todo.',
        bloque: null,
        monto: null,
        montoDesconocido: null,
        desvioBp: null,
        desvioDesconocidoBp: null,
      });
    });

    it('words the excess of Gustos in money', () => {
      const { frase } = calcularLecturaMes(
        resumen(1_000_000n, 500_000n, 380_000n, 200_000n),
        0n,
      );
      expect(frase).toEqual({
        texto: 'Gastaste $80.000 más de lo que te propusiste en gustos.',
        bloque: Bucket.Deseos,
        monto: 80_000n,
        montoDesconocido: null,
        desvioBp: 800n,
        desvioDesconocidoBp: null,
      });
    });

    it('words the excess of Necesidades in money', () => {
      const { frase } = calcularLecturaMes(
        resumen(1_000_000n, 580_000n, 300_000n, 200_000n),
        0n,
      );
      expect(frase?.texto).toBe(
        'Gastaste $80.000 más de lo que te propusiste en necesidades.',
      );
      expect(frase?.bloque).toBe(Bucket.Necesidades);
      expect(frase?.monto).toBe(80_000n);
    });

    it('words a shortfall of Ahorro as saving less', () => {
      const { frase } = calcularLecturaMes(
        resumen(1_000_000n, 500_000n, 300_000n, 140_000n),
        0n,
      );
      expect(frase?.texto).toBe(
        'Ahorraste $60.000 menos de lo que te propusiste.',
      );
      expect(frase?.bloque).toBe(Bucket.Ahorro);
      expect(frase?.monto).toBe(60_000n);
      expect(frase?.desvioBp).toBe(600n);
    });

    it('adds how much of the excess of Gustos is in Desconocido (VIS-17)', () => {
      const { frase } = calcularLecturaMes(
        resumen(1_000_000n, 500_000n, 380_000n, 200_000n),
        50_000n,
      );
      expect(frase?.texto).toBe(
        'Gastaste $80.000 más de lo que te propusiste en gustos. $50.000 son movimientos sin clasificar.',
      );
      expect(frase?.montoDesconocido).toBe(50_000n);
      expect(frase?.desvioDesconocidoBp).toBe(500n);
    });

    it('caps the Desconocido amount and points at the excess', () => {
      const { frase } = calcularLecturaMes(
        resumen(1_000_000n, 500_000n, 380_000n, 200_000n),
        120_000n,
      );
      expect(frase?.texto).toBe(
        'Gastaste $80.000 más de lo que te propusiste en gustos. $80.000 son movimientos sin clasificar.',
      );
      expect(frase?.montoDesconocido).toBe(80_000n);
      expect(frase?.desvioDesconocidoBp).toBe(800n);
    });

    it('leaves Desconocido out when the phrase is about another block', () => {
      const { frase } = calcularLecturaMes(
        resumen(1_000_000n, 580_000n, 300_000n, 200_000n),
        50_000n,
      );
      expect(frase?.texto).toBe(
        'Gastaste $80.000 más de lo que te propusiste en necesidades.',
      );
      expect(frase?.montoDesconocido).toBeNull();
      expect(frase?.desvioDesconocidoBp).toBeNull();
    });

    it('picks the block with the largest amount among those tied at the worst state', () => {
      // Necesidades 6 points over ($60.000), Gustos 9 points over ($90.000).
      const { frase } = calcularLecturaMes(
        resumen(1_000_000n, 560_000n, 390_000n, 200_000n),
        0n,
      );
      expect(frase?.bloque).toBe(Bucket.Deseos);
      expect(frase?.monto).toBe(90_000n);
    });

    it('breaks an amount tie in the order Necesidades, Gustos, Ahorro', () => {
      const { frase } = calcularLecturaMes(
        resumen(1_000_000n, 580_000n, 380_000n, 120_000n),
        0n,
      );
      expect(frase?.bloque).toBe(Bucket.Necesidades);
      expect(frase?.monto).toBe(80_000n);
    });

    it('rounds the goal of a spend block down, so a block off its goal never reads $0', () => {
      // Goal 30% of 105 = 31.5; round-half-up would allow 32 and read $0.
      const { frase } = calcularLecturaMes(resumen(105n, 52n, 32n, 21n), 0n);
      expect(frase?.bloque).toBe(Bucket.Deseos);
      expect(frase?.monto).toBe(1n);
      expect(frase?.texto).toBe(
        'Gastaste $1 más de lo que te propusiste en gustos.',
      );
    });

    it('rounds the goal of Ahorro up, so a shortfall never reads $0', () => {
      // Goal 20% of 104 = 20.8; rounding down would propose 20 and read $0.
      const { frase } = calcularLecturaMes(resumen(104n, 52n, 31n, 20n), 0n);
      expect(frase?.bloque).toBe(Bucket.Ahorro);
      expect(frase?.monto).toBe(1n);
    });
  });
});
