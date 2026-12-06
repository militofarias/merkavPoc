export type Jogo = {
  id: string;
  prova: string;
  rodada: string;
  data: string;
  hora: string;
  jogadores: string[];
  depende_de?: string[];
};

export type CronogramaInput = {
  fora_cg?: Record<string, string>;
  restricoes?: Record<
    string,
    {
      dias_proibidos?: string[];
      hora_minima?: Record<string, string>;
      hora_maxima?: Record<string, string>;
    }
  >;
  excecoes_feminino_21h?: string[];
  jogos: Jogo[];
};

const DIAS = [
  "segunda",
  "terca",
  "quarta",
  "quinta",
  "sexta",
  "sabado",
  "domingo",
];

function diaSemana(d: string): string {
  const dt = new Date(d + "T12:00:00");
  return DIAS[dt.getDay() === 0 ? 6 : dt.getDay() - 1];
}

function minutos(h: string): number {
  const [hh, mm] = h.split(":").map(Number);
  return hh * 60 + mm;
}

function classe(prova: string): number | null {
  const m = /^(\d+)/.exec(prova || "");
  return m ? parseInt(m[1], 10) : null;
}

function isMaster(prova: string): boolean {
  return (prova || "").includes("40");
}

function isFeminino(prova: string): boolean {
  return (prova || "").toUpperCase().includes("FS");
}

function isGrupo(rodada: string): boolean {
  const r = (rodada || "").trim().toLowerCase();
  return r === "tt" || r === "grupos" || r === "fase de grupos";
}

/** Restrição cadastrada substitui a regra genérica de fora de CG para esse atleta. */
function temRestricaoParticular(
  restr: CronogramaInput["restricoes"],
  jogador: string
): boolean {
  const r = restr?.[jogador];
  if (!r) return false;
  return !!(
    r.dias_proibidos?.length ||
    (r.hora_minima && Object.keys(r.hora_minima).length) ||
    (r.hora_maxima && Object.keys(r.hora_maxima).length)
  );
}

export function validar(data: CronogramaInput): {
  erros: string[];
  avisos: string[];
} {
  const erros: string[] = [];
  const avisos: string[] = [];
  const jogos = data.jogos || [];
  const fora = data.fora_cg || {};
  const restr = data.restricoes || {};
  const exc21 = new Set(data.excecoes_feminino_21h || []);
  const porId: Record<string, Jogo> = {};
  jogos.forEach((j) => (porId[j.id] = j));

  for (const j of jogos) {
    const dw = diaSemana(j.data);
    for (const p of j.jogadores) {
      if (fora[p] !== undefined && !temRestricaoParticular(restr, p)) {
        const minimo = fora[p];
        if (minimo && j.data < minimo) {
          erros.push(
            `${j.id}: ${p} em ${j.data} (liberado a partir de ${minimo})`
          );
        } else if (!minimo && DIAS.indexOf(dw) < 4) {
          erros.push(`${j.id}: ${p} fora de CG em ${dw}`);
        }
      }
      const r = restr[p] || {};
      if (r.dias_proibidos?.includes(dw)) {
        erros.push(`${j.id}: ${p} não pode ${dw}`);
      }
      const hmin = r.hora_minima?.[dw];
      if (hmin && minutos(j.hora) < minutos(hmin)) {
        erros.push(`${j.id}: ${p} ${dw} antes de ${hmin}`);
      }
      const hmax = r.hora_maxima?.[dw];
      if (hmax && minutos(j.hora) > minutos(hmax)) {
        erros.push(`${j.id}: ${p} ${dw} depois de ${hmax}`);
      }
    }
    if (isGrupo(j.rodada) && (dw === "sabado" || dw === "domingo")) {
      erros.push(`${j.id}: fase de grupos em ${dw}`);
    }
    if (
      isFeminino(j.prova) &&
      minutos(j.hora) >= 21 * 60 &&
      !j.jogadores.some((p) => exc21.has(p))
    ) {
      erros.push(`${j.id}: feminino às ${j.hora} sem exceção`);
    }
    for (const dep of j.depende_de || []) {
      const d = porId[dep];
      if (
        d &&
        (d.data > j.data ||
          (d.data === j.data && minutos(d.hora) >= minutos(j.hora)))
      ) {
        erros.push(`${j.id} antes ou junto de ${dep}`);
      }
    }
  }

  const agenda: Record<string, Jogo[]> = {};
  for (const j of jogos) {
    for (const p of j.jogadores) {
      const k = `${p}\t${j.data}`;
      if (!agenda[k]) agenda[k] = [];
      agenda[k].push(j);
    }
  }
  for (const [k, js] of Object.entries(agenda)) {
    if (js.length < 2) continue;
    const [p, d] = k.split("\t");
    avisos.push(
      `${p} em ${d}: ${js.map((x) => `${x.hora} ${x.prova}`).join(", ")}`
    );
    js.sort((a, b) => minutos(a.hora) - minutos(b.hora));
    for (let i = 0; i < js.length - 1; i++) {
      const a = js[i];
      const b = js[i + 1];
      if (a.hora === b.hora) {
        erros.push(`${p} ${d}: dois jogos às ${a.hora}`);
      }
      const ca = classe(a.prova);
      const cb = classe(b.prova);
      if (ca && cb && ca === cb && isMaster(b.prova) && !isMaster(a.prova)) {
        erros.push(`${p} ${d}: Master depois do normal`);
      } else if (ca && cb && ca < cb) {
        erros.push(
          `${p} ${d}: ${a.prova} antes de ${b.prova} (classe menor deve vir primeiro)`
        );
      }
    }
  }

  return { erros, avisos };
}