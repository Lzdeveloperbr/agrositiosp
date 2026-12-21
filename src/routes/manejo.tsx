import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { CarregandoDados } from "@/components/CarregandoDados";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLoteEmFoco } from "@/lib/lote-foco";
import {
  Thermometer,
  Droplets,
  Lightbulb,
  Utensils,
  Flame,
  ArrowRight,
  BookOpen,
  TrendingUp,
  Waves,
  Ruler,
  Sparkles,
  ShieldCheck,
  Footprints,
  Boxes,
  Timer,
  Scale,
  Truck,
  Activity,
  AlertTriangle,
  RefreshCw,
  CalendarClock,
  PackageCheck,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useEffect } from "react";
import { diffDias, parseData } from "@/lib/data";
import {
  calcularSilo,
  CFG_PADRAO,
  refCA,
  refConsumoDiaG,
  refPesoG,
  LINHAGEM_SILO_LABEL,
  type EntregaSilo,
  type Linhagem,
  type PesagemSilo,
  type Sexo,
  type SiloCfg,
} from "@/lib/silo";
import { calcularFases, CORTES_PADRAO, fasesDe, lerCortes } from "@/lib/racao-desempenho";
import { calcularResumoLote } from "@/lib/granja";
import { useFazenda } from "@/lib/cloud/fazenda";
import { fmtDataHora } from "@/lib/data";
import { WeeklyFlockReport } from "@/components/WeeklyFlockReport";
import { ROSS_AP95_SOURCE, ROSS_AP95_PHOTO_TARGETS } from "@/lib/ross-ap95";
import { decBR, qtd } from "@/lib/numeros";

export const Route = createFileRoute("/manejo")({
  head: () => ({
    meta: [
      { title: "Manejo do Frango — Aviário Pro" },
      {
        name: "description",
        content: "Protocolo profissional dia a dia: temperatura, equipamentos, luz, ração e CA.",
      },
      { property: "og:title", content: "Manejo do Frango — Aviário Pro" },
      {
        property: "og:description",
        content: "Protocolo profissional dia a dia: temperatura, equipamentos, luz, ração e CA.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ManejoPage,
});

// ============ PROTOCOLO PROFISSIONAL FRANGO DE CORTE (Cobb/Ross padrão integrador) ============

type DiaProtocolo = {
  dia: number;
  tempAr: [number, number]; // °C ambiente
  tempCama: [number, number]; // °C cama
  umidade: [number, number]; // %
  luzHoras: number;
  luzLux: number;
  racao: "Pré-inicial" | "Inicial" | "Crescimento" | "Final" | "Retirada";
  consumoG: number; // g/ave/dia esperado
  pesoG: number; // peso médio esperado g
  caEsperado: number; // FCR acumulado
  manejo: string[];
};

// Tabela consolidada (referência Cobb 500 / Ross 308 — padrão Bello/JBS)
const PROTOCOLO: DiaProtocolo[] = [
  {
    dia: 1,
    tempAr: [32, 33],
    tempCama: [30, 32],
    umidade: [60, 70],
    luzHoras: 23,
    luzLux: 30,
    racao: "Pré-inicial",
    consumoG: 14,
    pesoG: 56,
    caEsperado: 0.85,
    manejo: [
      "Pré-aquecer galpão 24h antes (cama a 30°C)",
      "Forno/campânula LIGADO em potência alta",
      "Bandejas de papel + comedouro infantil (1 para 80 aves)",
      "Bebedouro infantil + nipples regulados na altura do olho do pintinho",
      "Densidade inicial: círculos de proteção 40-50 aves/m²",
    ],
  },
  {
    dia: 2,
    tempAr: [32, 33],
    tempCama: [30, 32],
    umidade: [60, 70],
    luzHoras: 23,
    luzLux: 30,
    racao: "Pré-inicial",
    consumoG: 18,
    pesoG: 72,
    caEsperado: 0.88,
    manejo: [
      "Forno LIGADO",
      "Verificar papo cheio em 95% das aves de manhã",
      "Nipples na altura do olho — pressão 30-40 ml/min",
    ],
  },
  {
    dia: 3,
    tempAr: [31, 32],
    tempCama: [30, 32],
    umidade: [60, 70],
    luzHoras: 22,
    luzLux: 25,
    racao: "Pré-inicial",
    consumoG: 22,
    pesoG: 92,
    caEsperado: 0.9,
    manejo: ["Forno LIGADO", "Ampliar área dos círculos", "Limpar e renovar papel das bandejas"],
  },
  {
    dia: 4,
    tempAr: [31, 32],
    tempCama: [29, 31],
    umidade: [60, 70],
    luzHoras: 22,
    luzLux: 25,
    racao: "Pré-inicial",
    consumoG: 27,
    pesoG: 115,
    caEsperado: 0.92,
    manejo: [
      "Forno LIGADO (reduzir potência conforme aves)",
      "Iniciar transição: 50% bandeja + 50% prato infantil",
    ],
  },
  {
    dia: 5,
    tempAr: [30, 31],
    tempCama: [28, 30],
    umidade: [60, 70],
    luzHoras: 21,
    luzLux: 20,
    racao: "Pré-inicial",
    consumoG: 33,
    pesoG: 142,
    caEsperado: 0.95,
    manejo: [
      "Forno geralmente LIGADO de manhã/noite",
      "Nipples subindo gradativamente (altura do dorso)",
    ],
  },
  {
    dia: 6,
    tempAr: [30, 31],
    tempCama: [28, 30],
    umidade: [60, 70],
    luzHoras: 20,
    luzLux: 20,
    racao: "Pré-inicial",
    consumoG: 39,
    pesoG: 172,
    caEsperado: 0.97,
    manejo: [
      "Retirar progressivamente bandejas de papel",
      "Pratos automáticos descendo até o nível das aves",
    ],
  },
  {
    dia: 7,
    tempAr: [29, 30],
    tempCama: [27, 29],
    umidade: [60, 70],
    luzHoras: 20,
    luzLux: 20,
    racao: "Pré-inicial",
    consumoG: 46,
    pesoG: 205,
    caEsperado: 1.0,
    manejo: [
      "⚠️ TROCA DE FASE: Pré-inicial → Inicial em 1-2 dias",
      "PESAGEM SEMANAL — meta 180-210g",
      "Abrir círculos de proteção (ampliar 100% do galpão até dia 10)",
      "Retirar comedouros infantis, deixar apenas pratos automáticos",
      "Nipples na altura do dorso da ave",
    ],
  },
  {
    dia: 8,
    tempAr: [28, 30],
    tempCama: [26, 28],
    umidade: [55, 65],
    luzHoras: 19,
    luzLux: 20,
    racao: "Inicial",
    consumoG: 53,
    pesoG: 240,
    caEsperado: 1.03,
    manejo: ["INICIAR ração Inicial", "Forno apenas de madrugada (clima frio)"],
  },
  {
    dia: 9,
    tempAr: [28, 29],
    tempCama: [26, 28],
    umidade: [55, 65],
    luzHoras: 18,
    luzLux: 15,
    racao: "Inicial",
    consumoG: 61,
    pesoG: 280,
    caEsperado: 1.06,
    manejo: ["Forno só se T° ambiente < 26°C"],
  },
  {
    dia: 10,
    tempAr: [27, 29],
    tempCama: [25, 27],
    umidade: [55, 65],
    luzHoras: 18,
    luzLux: 15,
    racao: "Inicial",
    consumoG: 70,
    pesoG: 325,
    caEsperado: 1.1,
    manejo: ["Liberar 100% do galpão", "Revisar nipples — agora altura do bico erguido"],
  },
  {
    dia: 11,
    tempAr: [27, 28],
    tempCama: [25, 27],
    umidade: [55, 65],
    luzHoras: 18,
    luzLux: 15,
    racao: "Inicial",
    consumoG: 80,
    pesoG: 375,
    caEsperado: 1.13,
    manejo: ["Iniciar uso de exaustores conforme T°"],
  },
  {
    dia: 12,
    tempAr: [26, 28],
    tempCama: [24, 26],
    umidade: [55, 65],
    luzHoras: 18,
    luzLux: 15,
    racao: "Inicial",
    consumoG: 91,
    pesoG: 430,
    caEsperado: 1.16,
    manejo: ["Forno geralmente DESLIGADO (só clima frio)"],
  },
  {
    dia: 13,
    tempAr: [26, 27],
    tempCama: [24, 26],
    umidade: [55, 65],
    luzHoras: 18,
    luzLux: 15,
    racao: "Inicial",
    consumoG: 102,
    pesoG: 490,
    caEsperado: 1.2,
    manejo: ["Revolver cama nas linhas dos bebedouros"],
  },
  {
    dia: 14,
    tempAr: [25, 27],
    tempCama: [23, 25],
    umidade: [55, 65],
    luzHoras: 18,
    luzLux: 10,
    racao: "Inicial",
    consumoG: 114,
    pesoG: 555,
    caEsperado: 1.23,
    manejo: [
      "⚠️ TROCA DE FASE: Inicial → Crescimento em 2-3 dias",
      "PESAGEM SEMANAL — meta 500-580g",
      "Reduzir luz para condicionar consumo (intervalo escuro 4-6h)",
      "Pratos automáticos: nível da borda na altura do dorso",
    ],
  },
  {
    dia: 15,
    tempAr: [24, 26],
    tempCama: [22, 24],
    umidade: [55, 65],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 127,
    pesoG: 625,
    caEsperado: 1.27,
    manejo: ["INICIAR ração Crescimento"],
  },
  {
    dia: 16,
    tempAr: [24, 26],
    tempCama: [22, 24],
    umidade: [55, 65],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 140,
    pesoG: 700,
    caEsperado: 1.3,
    manejo: ["Acionar nebulizadores em T° > 28°C"],
  },
  {
    dia: 17,
    tempAr: [23, 25],
    tempCama: [21, 23],
    umidade: [50, 65],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 153,
    pesoG: 780,
    caEsperado: 1.34,
    manejo: ["Verificar uniformidade do lote (CV < 10%)"],
  },
  {
    dia: 18,
    tempAr: [23, 25],
    tempCama: [21, 23],
    umidade: [50, 65],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 167,
    pesoG: 865,
    caEsperado: 1.38,
    manejo: [],
  },
  {
    dia: 19,
    tempAr: [22, 24],
    tempCama: [20, 22],
    umidade: [50, 65],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 181,
    pesoG: 955,
    caEsperado: 1.42,
    manejo: [],
  },
  {
    dia: 20,
    tempAr: [22, 24],
    tempCama: [20, 22],
    umidade: [50, 65],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 195,
    pesoG: 1050,
    caEsperado: 1.45,
    manejo: ["Marca de 1kg — checar peso real"],
  },
  {
    dia: 21,
    tempAr: [22, 24],
    tempCama: [20, 22],
    umidade: [50, 65],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 209,
    pesoG: 1150,
    caEsperado: 1.49,
    manejo: ["⚠️ PESAGEM SEMANAL — meta 1.100-1.200g", "Aumentar ventilação"],
  },
  {
    dia: 22,
    tempAr: [22, 23],
    tempCama: [20, 22],
    umidade: [50, 65],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 222,
    pesoG: 1255,
    caEsperado: 1.53,
    manejo: [],
  },
  {
    dia: 23,
    tempAr: [21, 23],
    tempCama: [20, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 234,
    pesoG: 1365,
    caEsperado: 1.57,
    manejo: [],
  },
  {
    dia: 24,
    tempAr: [21, 23],
    tempCama: [20, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 246,
    pesoG: 1480,
    caEsperado: 1.61,
    manejo: [],
  },
  {
    dia: 25,
    tempAr: [21, 23],
    tempCama: [20, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Crescimento",
    consumoG: 257,
    pesoG: 1600,
    caEsperado: 1.65,
    manejo: ["Considerar transição para ração Final"],
  },
  {
    dia: 26,
    tempAr: [20, 22],
    tempCama: [20, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 267,
    pesoG: 1720,
    caEsperado: 1.69,
    manejo: ["INICIAR ração Final"],
  },
  {
    dia: 27,
    tempAr: [20, 22],
    tempCama: [20, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 276,
    pesoG: 1840,
    caEsperado: 1.73,
    manejo: [],
  },
  {
    dia: 28,
    tempAr: [20, 22],
    tempCama: [20, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 284,
    pesoG: 1960,
    caEsperado: 1.77,
    manejo: ["⚠️ PESAGEM SEMANAL — meta 1.900-2.050g"],
  },
  {
    dia: 29,
    tempAr: [20, 22],
    tempCama: [20, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 291,
    pesoG: 2080,
    caEsperado: 1.8,
    manejo: [],
  },
  {
    dia: 30,
    tempAr: [20, 22],
    tempCama: [20, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 297,
    pesoG: 2200,
    caEsperado: 1.83,
    manejo: ["Marca de 2,2kg"],
  },
  {
    dia: 31,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 302,
    pesoG: 2315,
    caEsperado: 1.86,
    manejo: [],
  },
  {
    dia: 32,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 306,
    pesoG: 2430,
    caEsperado: 1.89,
    manejo: [],
  },
  {
    dia: 33,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 309,
    pesoG: 2540,
    caEsperado: 1.92,
    manejo: [],
  },
  {
    dia: 34,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 311,
    pesoG: 2650,
    caEsperado: 1.95,
    manejo: [],
  },
  {
    dia: 35,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Final",
    consumoG: 312,
    pesoG: 2760,
    caEsperado: 1.98,
    manejo: ["⚠️ PESAGEM SEMANAL — meta 2.700-2.850g", "Avaliar primeira retirada (apanha leve)"],
  },
  {
    dia: 36,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Retirada",
    consumoG: 313,
    pesoG: 2870,
    caEsperado: 2.01,
    manejo: ["INICIAR ração Retirada (sem anticoccidiano)"],
  },
  {
    dia: 37,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Retirada",
    consumoG: 313,
    pesoG: 2975,
    caEsperado: 2.04,
    manejo: [],
  },
  {
    dia: 38,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Retirada",
    consumoG: 313,
    pesoG: 3080,
    caEsperado: 2.06,
    manejo: [],
  },
  {
    dia: 39,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Retirada",
    consumoG: 312,
    pesoG: 3180,
    caEsperado: 2.09,
    manejo: [],
  },
  {
    dia: 40,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Retirada",
    consumoG: 310,
    pesoG: 3275,
    caEsperado: 2.12,
    manejo: [],
  },
  {
    dia: 41,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Retirada",
    consumoG: 308,
    pesoG: 3370,
    caEsperado: 2.15,
    manejo: ["Jejum de pré-apanha 8-10h antes do embarque"],
  },
  {
    dia: 42,
    tempAr: [19, 22],
    tempCama: [19, 22],
    umidade: [50, 60],
    luzHoras: 18,
    luzLux: 10,
    racao: "Retirada",
    consumoG: 305,
    pesoG: 3460,
    caEsperado: 2.18,
    manejo: ["⚠️ ABATE — meta 3.400-3.500g · CA ≤ 1.75 (real)"],
  },
];

// Idade em dias começando em D0 (dia do alojamento = 0).
function idadeDias(dataEntrada: string): number {
  return Math.max(0, diffDias(dataEntrada));
}

// ============ ÁGUA: vazão, pressão e altura dos equipamentos por idade ============
type AguaRef = {
  faseDia: string;
  vazaoNipple: string;
  vazaoAve: string;
  pressaoCmH2O: string;
  alturaNipple: string;
  alturaPrato: string;
};
const AGUA: AguaRef[] = [
  {
    faseDia: "D0–D3",
    vazaoNipple: "30–40 ml/min",
    vazaoAve: "30–50 ml/dia",
    pressaoCmH2O: "10–15 cm H₂O",
    alturaNipple: "altura do OLHO",
    alturaPrato: "borda no chão (bandeja)",
  },
  {
    faseDia: "D4–D7",
    vazaoNipple: "40–50 ml/min",
    vazaoAve: "60–110 ml/dia",
    pressaoCmH2O: "15–20 cm H₂O",
    alturaNipple: "entre olho e dorso",
    alturaPrato: "borda 2–3 cm do piso",
  },
  {
    faseDia: "D8–D14",
    vazaoNipple: "50–60 ml/min",
    vazaoAve: "120–220 ml/dia",
    pressaoCmH2O: "20–25 cm H₂O",
    alturaNipple: "altura do DORSO",
    alturaPrato: "borda na altura do dorso",
  },
  {
    faseDia: "D15–D21",
    vazaoNipple: "60–70 ml/min",
    vazaoAve: "240–340 ml/dia",
    pressaoCmH2O: "25–30 cm H₂O",
    alturaNipple: "bico erguido 30°",
    alturaPrato: "subir para nível do dorso",
  },
  {
    faseDia: "D22–D28",
    vazaoNipple: "70–80 ml/min",
    vazaoAve: "350–470 ml/dia",
    pressaoCmH2O: "30–35 cm H₂O",
    alturaNipple: "bico erguido 45°",
    alturaPrato: "borda no nível do dorso",
  },
  {
    faseDia: "D29–D35",
    vazaoNipple: "80–90 ml/min",
    vazaoAve: "480–580 ml/dia",
    pressaoCmH2O: "35–40 cm H₂O",
    alturaNipple: "bico erguido 45°",
    alturaPrato: "borda no nível do dorso",
  },
  {
    faseDia: "D36–D42",
    vazaoNipple: "80–100 ml/min",
    vazaoAve: "580–700 ml/dia",
    pressaoCmH2O: "35–45 cm H₂O",
    alturaNipple: "bico erguido 45–60°",
    alturaPrato: "borda no nível do dorso",
  },
];

function aguaParaIdade(d: number): AguaRef {
  if (d <= 3) return AGUA[0];
  if (d <= 7) return AGUA[1];
  if (d <= 14) return AGUA[2];
  if (d <= 21) return AGUA[3];
  if (d <= 28) return AGUA[4];
  if (d <= 35) return AGUA[5];
  return AGUA[6];
}

// ============ LUZ: programa profissional com horários de liga/desliga ============
type LuzRef = {
  faseDia: string;
  horasLuz: number;
  horasEscuro: number;
  lux: number;
  pctBrilho: number; // % do dimmer
  acende: string; // horário de acender a luz
  apaga: string; // horário de apagar (início do escuro)
  cor: string; // cor recomendada da lâmpada
  obj: string;
};
const LUZ: LuzRef[] = [
  {
    faseDia: "D0–D1",
    horasLuz: 23,
    horasEscuro: 1,
    lux: 30,
    pctBrilho: 100,
    acende: "00:00",
    apaga: "23:00",
    cor: "Branca fria 6500K",
    obj: "Estimular consumo · localizar comida/água",
  },
  {
    faseDia: "D2–D3",
    horasLuz: 22,
    horasEscuro: 2,
    lux: 25,
    pctBrilho: 80,
    acende: "01:00",
    apaga: "23:00",
    cor: "Branca fria 6500K",
    obj: "Iniciar percepção de escuro",
  },
  {
    faseDia: "D4–D7",
    horasLuz: 20,
    horasEscuro: 4,
    lux: 20,
    pctBrilho: 70,
    acende: "02:00",
    apaga: "22:00",
    cor: "Branca neutra 4000K",
    obj: "Reduzir gradualmente, primeiro descanso real",
  },
  {
    faseDia: "D8–D14",
    horasLuz: 18,
    horasEscuro: 6,
    lux: 15,
    pctBrilho: 60,
    acende: "04:00",
    apaga: "22:00",
    cor: "Branca neutra 4000K",
    obj: "Bem-estar · regular ritmo circadiano",
  },
  {
    faseDia: "D15–D21",
    horasLuz: 18,
    horasEscuro: 6,
    lux: 10,
    pctBrilho: 40,
    acende: "04:00",
    apaga: "22:00",
    cor: "Branca quente 3000K",
    obj: "Reduzir agitação · controle de consumo",
  },
  {
    faseDia: "D22–D35",
    horasLuz: 18,
    horasEscuro: 6,
    lux: 10,
    pctBrilho: 40,
    acende: "04:00",
    apaga: "22:00",
    cor: "Branca quente 3000K",
    obj: "Manter ritmo · maximizar ganho",
  },
  {
    faseDia: "D36–D40",
    horasLuz: 20,
    horasEscuro: 4,
    lux: 10,
    pctBrilho: 40,
    acende: "03:00",
    apaga: "23:00",
    cor: "Branca quente 3000K",
    obj: "Aumentar consumo final",
  },
  {
    faseDia: "Pré-apanha",
    horasLuz: 24,
    horasEscuro: 0,
    lux: 5,
    pctBrilho: 20,
    acende: "—",
    apaga: "—",
    cor: "Azul (acalmar)",
    obj: "Acalmar 4h antes do embarque",
  },
];

function luzParaIdade(d: number): LuzRef {
  if (d <= 1) return LUZ[0];
  if (d <= 3) return LUZ[1];
  if (d <= 7) return LUZ[2];
  if (d <= 14) return LUZ[3];
  if (d <= 21) return LUZ[4];
  if (d <= 35) return LUZ[5];
  return LUZ[6];
}

// Bater cama: a cada 3 dias a partir de D6 (após formação inicial da cama)
function deveBaterCama(d: number): boolean {
  return d >= 6 && (d - 6) % 3 === 0;
}

const DIAS_LOTE = Array.from({ length: 43 }, (_, dia) => dia);
const CFG_LOCAL = (fazendaId: string) => `silo_pref_${fazendaId}`;

function protocoloDoDia(d: number): DiaProtocolo {
  if (d <= 0) {
    return {
      ...PROTOCOLO[0],
      dia: 0,
      pesoG: 43,
      consumoG: 0,
      caEsperado: 0,
      manejo: [
        "Receber pintinhos com galpão e cama pré-aquecidos",
        "Conferir temperatura de cloaca e distribuição das aves após o alojamento",
        "Garantir acesso imediato à água e ração sobre papel",
      ],
    };
  }
  if (d > 42)
    return {
      ...PROTOCOLO[41],
      dia: d,
      manejo: [
        "Ciclo prolongado: confirmar programa de ração e abate com a integradora",
        "Monitorar conforto térmico, densidade e qualidade da cama diariamente",
      ],
    };
  return PROTOCOLO[Math.min(PROTOCOLO.length - 1, d - 1)];
}

function ManejoPage() {
  const { client, fazendaId } = useFazenda();
  // Lote em foco, compartilhado com as outras telas; curvas pela linhagem e sexo do lote.
  const { lote: loteFoco, ativos, escolher, estado: estadoLotes } = useLoteEmFoco();
  const lote = loteFoco ?? undefined;
  const loteId = lote?.id ?? "";
  const linhagem: Linhagem = lote?.linhagem ?? "ross_ap95";
  const sexo: Sexo = lote?.sexo ?? "misto";
  const ehRossAp95 = linhagem === "ross_ap95";
  const [entregas, setEntregas] = useState<EntregaSilo[]>([]);
  const [pesagensSilo, setPesagensSilo] = useState<PesagemSilo[]>([]);
  const [cfgSilo, setCfgSilo] = useState<SiloCfg>(CFG_PADRAO);
  const [agora, setAgora] = useState(() => new Date());
  const [carregandoSilo, setCarregandoSilo] = useState(false);

  // idade D0 = 0. Protocolo interno usa dia 1..42, então protoIdx = idadeReal.
  const idadeReal = useMemo(() => (lote ? idadeDias(lote.dataEntrada) : 0), [lote]);
  const [diaSel, setDiaSel] = useState<number>(Math.min(60, idadeReal));
  const diaDisplay = Math.max(0, Math.min(60, diaSel));
  const dia = protocoloDoDia(diaDisplay);
  const agua = aguaParaIdade(diaDisplay);

  useEffect(() => {
    if (lote) setDiaSel(Math.min(60, idadeDias(lote.dataEntrada)));
  }, [lote?.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!fazendaId || !lote) {
      setEntregas([]);
      setPesagensSilo([]);
      setCfgSilo(CFG_PADRAO);
      return;
    }
    let cancelado = false;
    const carregar = async () => {
      setCarregandoSilo(true);
      // Mesmas leituras do Silo: entregas, pesagens físicas do silo e configuração.
      const [ent, pes, conf] = await Promise.all([
        client
          .from("entregas_racao")
          .select("id,data,quantidade_kg,lote_id")
          .eq("lote_id", lote.id)
          .order("data", { ascending: true }),
        client
          .from("silo_pesagens")
          .select("id,medido_em,estoque_kg")
          .eq("lote_id", lote.id)
          .order("medido_em"),
        client
          .from("silo_config")
          .select("*")
          .eq("lote_id", lote.id)
          .order("updated_at", { ascending: false })
          .limit(1),
      ]);
      if (cancelado) return;
      setEntregas(
        (ent.data || []).map((item) => ({
          id: item.id,
          data: item.data,
          kg: Number(item.quantidade_kg) || 0,
        })),
      );
      setPesagensSilo(
        (pes.data || []).map((p) => ({
          id: p.id,
          medidoEm: p.medido_em,
          kg: Number(p.estoque_kg),
        })),
      );
      const c = conf.data?.[0];
      setCfgSilo(
        c
          ? {
              capacidadeKg: Number(c.capacidade_kg),
              capacidadeOperacionalKg: c.capacidade_operacional_kg
                ? Number(c.capacidade_operacional_kg)
                : null,
              estoqueMinimoKg: Number(c.estoque_minimo_kg),
              margemSegurancaKg: Number(c.margem_seguranca_kg),
              cargaPadraoKg: Number(c.carga_padrao_kg),
              leadTimeHoras: Number(c.lead_time_horas),
              erroBalancaKg: Number(c.erro_balanca_kg),
              perdaPct: Number(c.perda_pct),
            }
          : CFG_PADRAO,
      );
      setCarregandoSilo(false);
    };
    void carregar();
    const polling = window.setInterval(carregar, 60_000);
    return () => {
      cancelado = true;
      window.clearInterval(polling);
    };
  }, [client, fazendaId, lote?.id]);

  // Indicadores estimados do lote, usando a mesma curva do silo.
  const caReal = useMemo(() => {
    if (!lote) return null;
    const resumo = calcularResumoLote(lote, linhagem, lote.sexo ?? "misto");
    return {
      peso: resumo.pesoProjetadoHojeG,
      pesoReal: resumo.ultimaPesagem?.idade === resumo.idade,
      meta: resumo.pesoEsperadoHojeG,
      diferenca: resumo.diferencaPesoPct,
      ca: resumo.caEsperada,
      idade: resumo.idade,
      diasSemPesar: resumo.diasSemPesar,
    };
  }, [lote, linhagem]);

  const silo = useMemo(
    () =>
      lote
        ? calcularSilo({
            agora,
            alojamento: lote.dataEntrada,
            qtdInicial: lote.quantidadeInicial,
            previsaoAbateDias: lote.previsaoAbateDias || 42,
            linhagem,
            sexo: lote.sexo ?? "misto",
            entries: lote.entries || [],
            entregas,
            pesagens: pesagensSilo,
            cfg: cfgSilo,
          })
        : null,
    [agora, cfgSilo, entregas, pesagensSilo, linhagem, lote],
  );

  const resumoLote = useMemo(
    () => (lote ? calcularResumoLote(lote, linhagem, lote.sexo ?? "misto") : null),
    [lote, linhagem],
  );

  // Dias de troca do lote, os mesmos do Silo e da ficha do lote (guardados no aparelho).
  const cortes = useMemo(() => (loteId ? lerCortes(loteId) : CORTES_PADRAO), [loteId]);

  const planoFase = useMemo(() => {
    if (!lote || !silo) return null;
    const programa = calcularFases({
      alojamento: lote.dataEntrada,
      agora,
      abateDias: lote.previsaoAbateDias || 42,
      cortes,
      estoqueAtualKg: silo.estoqueAtualKg,
      tRuptura: silo.tRuptura,
      integrarConsumo: (a, b) => silo.integrarConsumo(a, b),
    });
    const fase = programa.atual ?? programa.fases.at(-1);
    if (!fase) return null;
    const necessidadeKg = fase.kgRestante;
    const margemKg = silo.estoqueAtualKg - necessidadeKg;
    const margemSeguraKg = cfgSilo.margemSegurancaKg;
    const situacao = margemKg < 0 ? "falta" : margemKg < margemSeguraKg ? "atencao" : "seguro";
    return {
      fase: { nome: fase.nome, inicio: fase.inicioDia, fim: fase.fimDia },
      proxima: programa.proxima,
      diasParaTroca: programa.diasParaTroca,
      diasRestantes: Math.max(0, fase.fimDia - silo.idade),
      necessidadeKg,
      margemKg,
      situacao,
    };
  }, [agora, cfgSilo.margemSegurancaKg, cortes, lote, silo]);

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold flex items-center gap-2">
              <BookOpen className="h-7 w-7 text-primary" /> Manejo do Frango
            </h1>
            <p className="text-muted-foreground mt-1">
              {LINHAGEM_SILO_LABEL[linhagem]} · D0 = alojamento · manejo, desempenho e fechamento do
              lote
            </p>
          </div>
          {ativos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{LINHAGEM_SILO_LABEL[linhagem]}</Badge>
              <Select
                value={loteId}
                onValueChange={(v) => {
                  escolher(v);
                  const l = ativos.find((x) => x.id === v);
                  if (l) setDiaSel(Math.min(60, idadeDias(l.dataEntrada)));
                }}
              >
                <SelectTrigger className="w-56">
                  <SelectValue placeholder="Selecionar lote" />
                </SelectTrigger>
                <SelectContent>
                  {ativos.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      Lote {l.numero} · D{idadeDias(l.dataEntrada)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </header>

        {ativos.length === 0 && estadoLotes !== "pronto" && (
          <CarregandoDados estado={estadoLotes} texto="Carregando lotes…" />
        )}

        {ativos.length === 0 && estadoLotes === "pronto" && (
          <Card className="p-5 border-dashed">
            <div className="flex flex-wrap items-center gap-4">
              <div className="h-10 w-10 rounded-md bg-primary/10 grid place-items-center">
                <Activity className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">Nenhum lote ativo</h2>
                <p className="text-sm text-muted-foreground">
                  Crie ou reabra um lote para mostrar aves vivas, peso, consumo e saldo do silo
                  nesta tela.
                </p>
              </div>
              <Button asChild>
                <Link to="/granja">
                  Abrir granja <ArrowRight className="h-4 w-4 ml-1" />
                </Link>
              </Button>
            </div>
          </Card>
        )}

        {/* Indicadores zootécnicos */}
        {lote && caReal && (
          <Card className="p-5 bg-primary text-primary-foreground">
            <div className="flex items-center gap-2 mb-2 opacity-90">
              <TrendingUp className="h-5 w-5" />
              <span className="font-display font-semibold">
                Lote {lote.numero} · D{caReal.idade}
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-xs opacity-80">
                  Peso {caReal.pesoReal ? "medido hoje" : "projetado"}
                </p>
                <p className="text-2xl font-display font-bold">{decBR(caReal.peso, 0)} g</p>
              </div>
              <div>
                <p className="text-xs opacity-80">Padrão da linhagem</p>
                <p className="text-2xl font-display font-bold">{decBR(caReal.meta, 0)} g</p>
              </div>
              <div>
                <p className="text-xs opacity-80">Diferença da meta</p>
                <p className="text-2xl font-display font-bold">
                  {caReal.diferenca == null
                    ? "—"
                    : `${caReal.diferenca > 0 ? "+" : ""}${decBR(caReal.diferenca, 1)}%`}
                </p>
              </div>
              <div>
                <p className="text-xs opacity-80">CA de referência</p>
                <p className="text-2xl font-display font-bold">{decBR(caReal.ca, 2)}</p>
              </div>
            </div>
            {caReal.diasSemPesar > 3 && (
              <p className="text-xs mt-3 opacity-85">
                Pesagem atrasada há {caReal.diasSemPesar} dias. Registre o peso na granja para
                recalibrar crescimento e estoque.
              </p>
            )}
          </Card>
        )}

        {lote && silo && resumoLote && (
          <section className="space-y-3" aria-labelledby="operacao-lote">
            <div className="flex flex-wrap items-end justify-between gap-2 px-1">
              <div>
                <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground font-semibold">
                  Parâmetros reais do lote
                </p>
                <h2 id="operacao-lote" className="font-display text-xl font-bold">
                  Operação de hoje · D{resumoLote.idade}
                </h2>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <RefreshCw className={`h-3.5 w-3.5 ${carregandoSilo ? "animate-spin" : ""}`} />
                Atualizado{" "}
                {agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <LoteMetric
                icon={Activity}
                label="Aves vivas"
                value={resumoLote.vivas.toLocaleString("pt-BR")}
                hint={`${resumoLote.baixas.toLocaleString("pt-BR")} baixas · ${decBR(resumoLote.mortalidadePct, 2)}%`}
              />
              <LoteMetric
                icon={Scale}
                label="Peso atual"
                value={`${decBR(silo.pesoAtualG, 0)} g`}
                hint={
                  silo.ultPesagem ? `pesado no D${silo.ultPesagem.idade}` : "estimado pela curva"
                }
              />
              <LoteMetric
                icon={Utensils}
                label="Consumo hoje"
                value={`${silo.consumoHojeKg.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kg`}
                hint={`${decBR(silo.consumoKgPor1000Dia, 1)} kg/1.000 aves`}
              />
              <LoteMetric
                icon={Boxes}
                label="Saldo no silo"
                value={`${silo.estoqueAtualKg.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kg`}
                hint={`faixa ${decBR(silo.faixa.min, 0)}–${decBR(silo.faixa.max, 0)} kg`}
              />
            </div>

            {planoFase && (
              <Card
                className={`overflow-hidden border-l-4 ${planoFase.situacao === "falta" ? "border-l-destructive" : planoFase.situacao === "atencao" ? "border-l-warning" : "border-l-success"}`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr_1fr]">
                  <div className="p-4 border-b lg:border-b-0 lg:border-r border-border">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CalendarClock className="h-4 w-4 text-primary" /> Fase atual
                    </div>
                    <p className="mt-1 text-xl font-display font-bold">
                      {planoFase.fase.nome} · D{planoFase.fase.inicio}–D{planoFase.fase.fim}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {planoFase.proxima && planoFase.diasParaTroca !== null
                        ? `${planoFase.diasParaTroca <= 1 ? "Troca amanhã" : `${qtd(planoFase.diasParaTroca, "dia", "dias")} até a troca`} para ${planoFase.proxima.nome}.`
                        : `${qtd(planoFase.diasRestantes, "dia", "dias")} até o abate previsto.`}
                    </p>
                  </div>
                  <div className="p-4 border-b lg:border-b-0 lg:border-r border-border">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Utensils className="h-4 w-4 text-primary" /> Necessário até o fim da fase
                    </div>
                    <p className="mt-1 text-xl font-display font-bold">
                      {planoFase.necessidadeKg.toLocaleString("pt-BR", {
                        maximumFractionDigits: 0,
                      })}{" "}
                      kg
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Calculado com aves vivas, peso e perdas do lote.
                    </p>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {planoFase.situacao === "seguro" ? (
                        <PackageCheck className="h-4 w-4 text-success" />
                      ) : (
                        <AlertTriangle
                          className={`h-4 w-4 ${planoFase.situacao === "falta" ? "text-destructive" : "text-warning"}`}
                        />
                      )}
                      Saldo ao chegar na troca
                    </div>
                    <p
                      className={`mt-1 text-xl font-display font-bold ${planoFase.margemKg < 0 ? "text-destructive" : planoFase.situacao === "atencao" ? "text-warning" : "text-success"}`}
                    >
                      {planoFase.margemKg >= 0 ? "Sobra " : "Falta "}
                      {Math.abs(planoFase.margemKg).toLocaleString("pt-BR", {
                        maximumFractionDigits: 0,
                      })}{" "}
                      kg
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {planoFase.situacao === "falta"
                        ? "Providencie ração antes da troca de fase."
                        : planoFase.situacao === "atencao"
                          ? "Margem abaixo da segurança configurada."
                          : "Margem segura para concluir esta fase."}
                    </p>
                  </div>
                </div>
              </Card>
            )}

            <div className="grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-3">
              <Card className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Autonomia estimada</p>
                    <p className="text-2xl font-display font-bold mt-0.5">
                      {decBR(silo.autonomiaDias, 1)} dias
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {silo.tRuptura
                        ? `Previsão de término: ${fmtDataHora(silo.tRuptura)}`
                        : "Saldo suficiente para mais de 7 dias"}
                    </p>
                  </div>
                  <Timer className="h-6 w-6 text-primary" />
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(0, (silo.estoqueAtualKg / Math.max(1, cfgSilo.capacidadeOperacionalKg || cfgSilo.capacidadeKg)) * 100))}%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                  <span>
                    {(
                      (silo.estoqueAtualKg /
                        Math.max(1, cfgSilo.capacidadeOperacionalKg || cfgSilo.capacidadeKg)) *
                      100
                    ).toFixed(0)}
                    % do silo
                  </span>
                  <span>Confiança {silo.confianca}%</span>
                </div>
              </Card>

              <Card className="p-4">
                <div className="flex items-start gap-3">
                  {silo.pedidoRecomendadoKg > 0 ? (
                    <AlertTriangle className="h-5 w-5 text-warning shrink-0" />
                  ) : (
                    <ShieldCheck className="h-5 w-5 text-success shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm">
                      {silo.pedidoRecomendadoKg > 0
                        ? "Programar próxima carga"
                        : "Abastecimento dentro do planejado"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {silo.pedidoRecomendadoKg > 0
                        ? `Pedido recomendado: ${silo.pedidoRecomendadoKg.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kg.`
                        : `Consumo de amanhã: ${silo.consumoAmanhaKg.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kg.`}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Cálculo por peso das aves, idade, baixas e entregas deste lote.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 mt-4">
                  <Button asChild size="sm">
                    <Link to="/silo">
                      <Boxes className="h-4 w-4 mr-1" /> Abrir silo
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/entregas-racao">
                      <Truck className="h-4 w-4 mr-1" /> Entregas
                    </Link>
                  </Button>
                </div>
              </Card>
            </div>
          </section>
        )}

        {diaDisplay > 42 && (
          <p className="border-l-2 border-primary pl-3 text-sm text-muted-foreground">
            D{diaDisplay}: ciclo prolongado. Parâmetros ambientais orientativos; confirme o programa
            com o técnico da integradora. Valores além da curva disponível não são objetivos
            oficiais.
          </p>
        )}
        {/* Seletor de dia */}
        <Card className="p-4" style={{ background: "var(--gradient-surface)" }}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-semibold">Selecionar dia do lote</h2>
            <div className="flex items-center gap-2">
              {lote && diaDisplay !== Math.min(60, idadeReal) && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDiaSel(Math.min(60, idadeReal))}
                >
                  Ir para hoje
                </Button>
              )}
              <Badge variant="outline">D{diaDisplay} / D60</Badge>
            </div>
          </div>
          <div className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-14 gap-1.5">
            {Array.from({ length: 61 }, (_, d) => d).map((d) => {
              const p = protocoloDoDia(d);
              const isPesagem = d > 0 && d % 7 === 0;
              const isTroca = p.manejo.some(
                (m) => m.includes("TROCA") || m.includes("INICIAR ração"),
              );
              const isCama = deveBaterCama(d);
              return (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  key={d}
                  onClick={() => setDiaSel(d)}
                  aria-label={`Dia ${d}${lote && d === Math.min(60, idadeReal) ? ", hoje" : ""}`}
                  className={`aspect-square size-auto min-h-9 rounded-md text-xs font-semibold tabular-nums border transition ${
                    diaSel === d
                      ? "bg-primary text-primary-foreground border-primary"
                      : lote && d === Math.min(60, idadeReal)
                        ? "ring-2 ring-primary/60 bg-primary/10 border-primary/40"
                        : isPesagem
                          ? "bg-amber-500/20 border-amber-500/40 hover:bg-amber-500/30"
                          : isTroca
                            ? "bg-blue-500/20 border-blue-500/40 hover:bg-blue-500/30"
                            : isCama
                              ? "bg-emerald-500/15 border-emerald-500/40 hover:bg-emerald-500/25"
                              : "bg-muted/40 border-border hover:bg-muted"
                  }`}
                >
                  {d}
                </Button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 mt-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-amber-500/40" /> Pesagem semanal
            </span>
            <span className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-blue-500/40" /> Troca de ração / fase
            </span>
            <span className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-emerald-500/40" /> Bater cama (3/3 dias)
            </span>
          </div>
        </Card>

        {/* Detalhe do dia */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <ParamCard
            icon={<Thermometer className="h-5 w-5" />}
            label="Temp. ambiente"
            value={`${dia.tempAr[0]}–${dia.tempAr[1]}°C`}
            hint={`Cama: ${dia.tempCama[0]}–${dia.tempCama[1]}°C`}
          />
          <ParamCard
            icon={<Droplets className="h-5 w-5" />}
            label="Umidade"
            value={`${dia.umidade[0]}–${dia.umidade[1]}%`}
            hint="Relativa do ar"
          />
          <ParamCard
            icon={<Lightbulb className="h-5 w-5" />}
            label="Luz"
            value={`${luzParaIdade(diaDisplay).horasLuz}h · ${luzParaIdade(diaDisplay).pctBrilho}%`}
            hint={`${luzParaIdade(diaDisplay).lux} lux · acende ${luzParaIdade(diaDisplay).acende} / apaga ${luzParaIdade(diaDisplay).apaga}`}
          />
          <ParamCard
            icon={<Utensils className="h-5 w-5" />}
            label="Ração"
            value={fasesDe(cortes).find((f) => diaDisplay <= f.ate)?.nome ?? dia.racao}
            hint={`${decBR(refConsumoDiaG(diaDisplay, linhagem, sexo), 0)} g/ave/dia · peso ${decBR(refPesoG(diaDisplay, linhagem, sexo), 0)} g`}
          />
        </div>

        {/* Água & altura dos equipamentos do dia */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <ParamCard
            icon={<Waves className="h-5 w-5" />}
            label="Vazão nipple"
            value={agua.vazaoNipple}
            hint={`~ ${agua.vazaoAve} por ave`}
          />
          <ParamCard
            icon={<Droplets className="h-5 w-5" />}
            label="Pressão linha"
            value={agua.pressaoCmH2O}
            hint="Coluna d'água no regulador"
          />
          <ParamCard
            icon={<Ruler className="h-5 w-5" />}
            label="Altura nipple"
            value={agua.alturaNipple}
            hint="Ajustar diariamente"
          />
          <ParamCard
            icon={<Ruler className="h-5 w-5" />}
            label="Altura prato/comedouro"
            value={agua.alturaPrato}
            hint="Borda no nível certo evita desperdício"
          />
        </div>

        <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
          <h3 className="font-display font-semibold text-lg mb-3 flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" /> Manejo do D{diaDisplay}
          </h3>
          <ul className="space-y-2">
            {deveBaterCama(diaDisplay) && (
              <li className="text-sm flex gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
                <Sparkles className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  BATER CAMA hoje (rotina 3 em 3 dias) — revolver toda a área, soltar torrões,
                  equalizar umidade. Reduz amônia, pododermatite e coccidiose.
                </span>
              </li>
            )}
            <li className="text-sm flex gap-2">
              <Waves className="h-4 w-4 shrink-0 mt-0.5 text-sky-500" />
              <span>
                Conferir vazão dos nipples ({agua.vazaoNipple}), pressão ({agua.pressaoCmH2O}) e
                altura ({agua.alturaNipple}). Lavar linha 1× por semana.
              </span>
            </li>
            {dia.manejo.length === 0 ? (
              <li className="text-sm text-muted-foreground">
                Manutenção da rotina. Monitorar temperatura, água e ração.
              </li>
            ) : (
              dia.manejo.map((m, i) => (
                <li
                  key={i}
                  className={`text-sm flex gap-2 ${m.startsWith("⚠️") ? "font-semibold text-amber-600 dark:text-amber-400" : ""}`}
                >
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>{m}</span>
                </li>
              ))
            )}
          </ul>
        </Card>

        {/* Tabs com guias completos */}
        <Tabs defaultValue="semanal">
          <TabsList className="flex flex-wrap w-full h-auto">
            <TabsTrigger value="semanal">Semanal</TabsTrigger>
            <TabsTrigger value="equipamentos">Equip.</TabsTrigger>
            <TabsTrigger value="agua">Água & Cama</TabsTrigger>
            <TabsTrigger value="luz">Luz</TabsTrigger>
            <TabsTrigger value="calo">Anti-calo</TabsTrigger>
            <TabsTrigger value="vazio">Vazio Sanit.</TabsTrigger>
            <TabsTrigger value="excelencia">Excelência</TabsTrigger>
            <TabsTrigger value="ca">CA</TabsTrigger>
          </TabsList>

          <TabsContent value="semanal" className="mt-4 space-y-6">
            {lote && <WeeklyFlockReport lote={lote} />}
            <section className="space-y-3">
              <h3 className="font-display text-2xl">
                Peso {LINHAGEM_SILO_LABEL[linhagem]} · dia a dia
              </h3>
              <p className="text-sm text-muted-foreground">
                Referência da linhagem do lote ({sexo}).
                {ehRossAp95
                  ? " Aviagen 2022; metas da ficha da integradora aparecem em coluna separada."
                  : ""}{" "}
                Sexo específico usa ajuste estimado; não é tabela oficial por sexo.
              </p>
              {ehRossAp95 && (
                <a
                  className="text-sm text-primary underline"
                  href={ROSS_AP95_SOURCE}
                  target="_blank"
                  rel="noreferrer"
                >
                  Referência Aviagen
                </a>
              )}
              <div className="max-h-80 overflow-auto border-y border-border">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      {[
                        "Idade",
                        `Referência ${sexo}`,
                        ...(ehRossAp95 ? ["Meta da ficha"] : []),
                        "Projeção do lote",
                        "Peso medido",
                      ].map((h) => (
                        <th key={h} className="p-3 text-right first:text-left">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 57 }, (_, d) => (
                      <tr key={d} className="border-t border-border">
                        <td className="p-3">D{d}</td>
                        <td className="p-3 text-right">
                          {decBR(refPesoG(d, linhagem, sexo), 0)} g
                        </td>
                        {ehRossAp95 && (
                          <td className="p-3 text-right">
                            {ROSS_AP95_PHOTO_TARGETS[d] ? `${ROSS_AP95_PHOTO_TARGETS[d]} g` : "—"}
                          </td>
                        )}
                        <td className="p-3 text-right">
                          {resumoLote ? `${decBR(resumoLote.projetarPesoG(d), 0)} g` : "—"}
                        </td>
                        <td className="p-3 text-right">
                          {resumoLote?.pesagens.find((p) => p.idade === d)?.pesoG ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="border-y border-border py-4 space-y-2">
              <h3 className="font-display text-2xl">Prioridades de manejo</h3>
              <ul className="list-disc pl-5 text-sm space-y-2">
                <li>
                  D0–D7: acesso imediato à água e ração; conferir distribuição e enchimento de papo.
                  Luz 23 h com 1 h de escuro e 30–40 lux na altura das aves.
                </li>
                <li>
                  Após D7: planejar 4–6 h de escuro conforme integradora; verificar lux, não apenas
                  porcentagem de brilho do controlador.
                </li>
                <li>
                  Inspecionar vazamentos, altura dos nipples e acesso aos comedouros diariamente;
                  pressão e vazão seguem o fabricante e o consumo medido.
                </li>
                <li>
                  A partir de D6: revisar a cama a cada 3 dias; revolver apenas conforme condição da
                  cama, evitando poeira, frio e estresse das aves.
                </li>
                <li>
                  Pesagem semanal com amostra representativa de vários pontos do galpão; registrar
                  uniformidade e comparar o ganho, água e ração.
                </li>
                <li>
                  Queda de consumo ou aumento de mortalidade: avisar o técnico e veterinário;
                  ajustar ventilação pela condição interna, sem acionar nebulização automaticamente.
                </li>
              </ul>
            </section>
            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-3">Resumo por semana</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground uppercase">
                    <tr className="border-b border-border">
                      <th className="text-left py-2">Sem.</th>
                      <th className="text-left py-2">Dias</th>
                      <th className="text-right py-2">Peso meta</th>
                      <th className="text-right py-2">CA</th>
                      <th className="text-right py-2">Temp.</th>
                      <th className="text-left py-2 pl-3">Ração</th>
                      <th className="text-left py-2 pl-3">Foco</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        sem: 1,
                        fim: 7,
                        dias: "D0–D7",
                        temp: "32→29°C",
                        racao: "Pré-inicial",
                        foco: "Pintinho · forno · papel · infantil",
                      },
                      {
                        sem: 2,
                        fim: 14,
                        dias: "D8–D14",
                        temp: "29→25°C",
                        racao: "Inicial",
                        foco: "Liberar galpão · subir nipples",
                      },
                      {
                        sem: 3,
                        fim: 21,
                        dias: "D15–D21",
                        temp: "25→22°C",
                        racao: "Crescimento",
                        foco: "Ventilação · uniformidade",
                      },
                      {
                        sem: 4,
                        fim: 28,
                        dias: "D22–D28",
                        temp: "22→20°C",
                        racao: "Cresc/Final",
                        foco: "Nebulizar · máx. consumo",
                      },
                      {
                        sem: 5,
                        fim: 35,
                        dias: "D29–D35",
                        temp: "20°C",
                        racao: "Final",
                        foco: "Pré-apanha · cama seca",
                      },
                      {
                        sem: 6,
                        fim: 42,
                        dias: "D36–D42",
                        temp: "20°C",
                        racao: "Retirada",
                        foco: "Jejum · embarque",
                      },
                    ].map((s) => (
                      <tr key={s.sem} className="border-b border-border/50">
                        <td className="py-2 font-bold">{s.sem}ª</td>
                        <td className="py-2">{s.dias}</td>
                        <td className="py-2 text-right tabular-nums">
                          {decBR(refPesoG(s.fim, linhagem, sexo), 0)} g
                        </td>
                        <td className="py-2 text-right tabular-nums">
                          {decBR(refCA(s.fim, linhagem, sexo), 2)}
                        </td>
                        <td className="py-2 text-right">{s.temp}</td>
                        <td className="py-2 pl-3">{s.racao}</td>
                        <td className="py-2 pl-3 text-muted-foreground">{s.foco}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="equipamentos" className="mt-4 space-y-3">
            <EquipCard
              titulo="Forno / Campânula"
              itens={[
                "LIGADO: dia 1 ao 7 (24h)",
                "Reduzir potência: dia 8 ao 12 (madrugada)",
                "DESLIGAR: a partir do dia 13 (só clima frio)",
                "Pré-aquecer galpão 24h antes do alojamento (cama 30°C)",
              ]}
            />
            <EquipCard
              titulo="Comedouro infantil (bandejas/papel)"
              itens={[
                "USAR: dia 1 ao 7 — 1 bandeja para cada 80 aves",
                "Transição 50/50 com pratos: dia 4 ao 6",
                "RETIRAR: a partir do dia 7-8",
                "Sempre limpar e renovar o papel diariamente",
              ]}
            />
            <EquipCard
              titulo="Pratos automáticos"
              itens={[
                "Iniciar oferta: dia 4",
                "Altura: borda no nível do dorso da ave",
                "Subir gradativamente conforme crescimento",
                "1 prato para 60-70 aves (densidade Cobb)",
              ]}
            />
            <EquipCard
              titulo="Nipples (bebedouros)"
              itens={[
                "Dia 1-3: altura do OLHO do pintinho",
                "Dia 4-7: altura entre olho e dorso",
                "Dia 8-14: altura do DORSO",
                "Dia 15+: bico levemente erguido (45°)",
                "Pressão: 30-40 ml/min na 1ª semana, 50-80 ml/min depois",
                "1 nipple para 10-12 aves",
              ]}
            />
            <EquipCard
              titulo="Densidade"
              itens={[
                "Círculos iniciais: 40-50 aves/m²",
                "Liberação 100% galpão: dia 10",
                "Final: 12-14 aves/m² (frango pesado 3kg+)",
              ]}
            />
          </TabsContent>

          <TabsContent value="agua" className="mt-4 space-y-3">
            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-3 flex items-center gap-2">
                <Waves className="h-5 w-5 text-sky-500" /> Água: vazão, pressão e altura por idade
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground uppercase">
                    <tr className="border-b border-border">
                      <th className="text-left py-2">Fase</th>
                      <th className="text-left py-2 pl-3">Vazão nipple</th>
                      <th className="text-left py-2 pl-3">Consumo/ave</th>
                      <th className="text-left py-2 pl-3">Pressão</th>
                      <th className="text-left py-2 pl-3">Altura nipple</th>
                      <th className="text-left py-2 pl-3">Altura prato</th>
                    </tr>
                  </thead>
                  <tbody>
                    {AGUA.map((a, i) => (
                      <tr key={i} className="border-b border-border/50">
                        <td className="py-2 font-bold">{a.faseDia}</td>
                        <td className="py-2 pl-3">{a.vazaoNipple}</td>
                        <td className="py-2 pl-3">{a.vazaoAve}</td>
                        <td className="py-2 pl-3">{a.pressaoCmH2O}</td>
                        <td className="py-2 pl-3">{a.alturaNipple}</td>
                        <td className="py-2 pl-3">{a.alturaPrato}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 p-3 rounded-md bg-sky-500/10 border border-sky-500/30 text-sm space-y-1">
                <p>
                  <strong>Regra de ouro:</strong> consumo de água = ~1,8× consumo de ração. Queda
                  &gt; 20% em 24h = alerta sanitário.
                </p>
                <p>
                  <strong>Teste de vazão:</strong> medir com copo graduado por 60s em 3 pontos da
                  linha (início, meio, fim). Diferença &gt; 10% indica entupimento ou pressão
                  desregulada.
                </p>
                <p>
                  <strong>Higiene:</strong> flush diário das linhas nos primeiros 7 dias;
                  sanitização semanal (peróxido ou ácido orgânico) durante todo o lote.
                </p>
              </div>
            </Card>

            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-3 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-emerald-500" /> Manejo da cama (bater cama 3 em 3
                dias)
              </h3>
              <ul className="space-y-2 text-sm">
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    <strong>D0 ao D5:</strong> não revolver. Apenas retirar torrões úmidos pontuais
                    embaixo de nipples.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    <strong>D6 em diante:</strong> bater cama a cada 3 dias (D6, D9, D12, D15…) com
                    enxada ou rotativa leve, soltando torrões e equalizando umidade (ideal 20–25%).
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    <strong>Linhas de bebedouro:</strong> revolver diariamente — é onde acumula mais
                    umidade e amônia.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    <strong>Indicadores de cama ruim:</strong> amônia &gt; 20 ppm (arde no olho),
                    torrões duros, pododermatite (lesão na pata), peito sujo.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    <strong>Correção:</strong> umidade alta → aumentar ventilação + cal virgem na
                    linha do bebedouro (200 g/m²). Cama muito seca/poeira → leve umidificação por
                    nebulizador.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    <strong>Última semana:</strong> manter cama o mais seca possível, suspender
                    bater cama 3 dias antes da apanha.
                  </span>
                </li>
              </ul>
            </Card>
          </TabsContent>
          <TabsContent value="luz" className="mt-4 space-y-3">
            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-3 flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-amber-500" /> Programa de luz profissional
                (horários, brilho e cor)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground uppercase">
                    <tr className="border-b border-border">
                      <th className="text-left py-2">Fase</th>
                      <th className="text-right py-2">Luz</th>
                      <th className="text-right py-2">Escuro</th>
                      <th className="text-right py-2">Lux</th>
                      <th className="text-right py-2">Brilho</th>
                      <th className="text-center py-2 px-2">Acende</th>
                      <th className="text-center py-2 px-2">Apaga</th>
                      <th className="text-left py-2 pl-2">Cor lâmpada</th>
                      <th className="text-left py-2 pl-3">Objetivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {LUZ.map((r, i) => (
                      <tr key={i} className="border-b border-border/50">
                        <td className="py-2 font-bold">{r.faseDia}</td>
                        <td className="py-2 text-right tabular-nums">{r.horasLuz}h</td>
                        <td className="py-2 text-right tabular-nums">{r.horasEscuro}h</td>
                        <td className="py-2 text-right tabular-nums">{r.lux}</td>
                        <td className="py-2 text-right tabular-nums font-semibold text-amber-600">
                          {r.pctBrilho}%
                        </td>
                        <td className="py-2 text-center font-mono">{r.acende}</td>
                        <td className="py-2 text-center font-mono">{r.apaga}</td>
                        <td className="py-2 pl-2">{r.cor}</td>
                        <td className="py-2 pl-3 text-muted-foreground">{r.obj}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-md bg-amber-500/10 border border-amber-500/30">
                  <strong>Regra do dimmer:</strong> nunca apagar de uma vez. Reduzir o brilho ao
                  longo de 15–30 min antes do escuro e subir aos poucos ao acender. Ave assustada
                  com apagão repentino se amontoa e morre por sufocação.
                </div>
                <div className="p-3 rounded-md bg-sky-500/10 border border-sky-500/30">
                  <strong>Escuro contínuo:</strong> bloco único de 4–6 h (ex.: 22h–04h) melhora
                  ganho de peso, imunidade e reduz pododermatite. Evite escuros fracionados depois
                  de D14.
                </div>
                <div className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/30">
                  <strong>Uniformidade:</strong> medir lux em 5 pontos do galpão (entradas, meio,
                  fundo). Variação máxima ±20%. Sombra/canto escuro = aglomeração e refugo.
                </div>
                <div className="p-3 rounded-md bg-purple-500/10 border border-purple-500/30">
                  <strong>Cor da lâmpada:</strong> branca fria (6500K) estimula consumo no início;
                  quente (3000K) acalma na fase final. Luz azul/verde só na pré-apanha para reduzir
                  estresse.
                </div>
              </div>
            </Card>

            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-2">Programa do D{diaDisplay}</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Horas de luz</p>
                  <p className="text-xl font-bold">{luzParaIdade(diaDisplay).horasLuz}h</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Brilho dimmer</p>
                  <p className="text-xl font-bold text-amber-600">
                    {luzParaIdade(diaDisplay).pctBrilho}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Acende</p>
                  <p className="text-xl font-bold font-mono">{luzParaIdade(diaDisplay).acende}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase">Apaga</p>
                  <p className="text-xl font-bold font-mono">{luzParaIdade(diaDisplay).apaga}</p>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="calo" className="mt-4 space-y-3">
            <Card
              className="p-5"
              style={{ background: "var(--gradient-primary)", color: "var(--primary-foreground)" }}
            >
              <h3 className="font-display font-semibold text-lg flex items-center gap-2">
                <Footprints className="h-5 w-5" /> Prevenção de calo (pododermatite)
              </h3>
              <p className="text-sm opacity-90 mt-1">
                Calo de pata é o principal defeito que desclassifica frango no frigorífico e derruba
                sua nota. 90% dos casos são causados por CAMA ÚMIDA. Zerar calo = mais R$ no bolso.
              </p>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
                <h4 className="font-display font-semibold mb-3 flex items-center gap-2">
                  <Droplets className="h-5 w-5 text-sky-500" /> Água & nipples (causa nº 1)
                </h4>
                <ul className="space-y-2 text-sm">
                  {[
                    "Zero vazamento — nipple pingando molha a cama e queima a pata em 6h",
                    "Pressão correta por idade (ver tabela Água) — pressão alta = respinga na cama",
                    "Altura sempre no ponto certo: bico levemente erguido, nunca abaixado",
                    "Passar na linha 2x/dia checando cada nipple, trocar defeituosos na hora",
                    "Bandeja de recolhimento embaixo da linha se houver vazamento crônico",
                  ].map((t, i) => (
                    <li key={i} className="flex gap-2">
                      <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
                <h4 className="font-display font-semibold mb-3 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-emerald-500" /> Cama (causa nº 2)
                </h4>
                <ul className="space-y-2 text-sm">
                  {[
                    "Umidade ideal 20–25% — mais que isso já queima a pata",
                    "Bater cama a cada 3 dias (D6, D9, D12…) — obrigatório",
                    "Revolver linha do bebedouro TODO dia — é onde forma torrão",
                    "Cal virgem 200g/m² na linha úmida antes de secar",
                    "Espessura mínima 8–10 cm de maravalha nova ou 12–15 cm reutilizada",
                    "Nunca compactar — bater profundo, soltar até o piso",
                  ].map((t, i) => (
                    <li key={i} className="flex gap-2">
                      <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
                <h4 className="font-display font-semibold mb-3 flex items-center gap-2">
                  <Waves className="h-5 w-5 text-purple-500" /> Ventilação
                </h4>
                <ul className="space-y-2 text-sm">
                  {[
                    "Ventilação mínima 24h/dia mesmo no frio — retira umidade",
                    "Umidade relativa do ar ≤ 65% após D14",
                    "Sem sofrer com condensação no teto (pinga em cima da cama)",
                    "Exaustores limpos — sujo perde 30% da vazão",
                    "Placa evaporativa só quando T° > 28°C — usar excessivamente encharca cama",
                  ].map((t, i) => (
                    <li key={i} className="flex gap-2">
                      <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
                <h4 className="font-display font-semibold mb-3 flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-amber-500" /> Nutrição & manejo
                </h4>
                <ul className="space-y-2 text-sm">
                  {[
                    "Sódio da ração no ponto — sódio alto = ave bebe mais = mais umidade na cama",
                    "Biotina e zinco orgânico na inicial reforçam a pele da pata",
                    "Densidade final ≤ 30 kg/m² (frango pesado)",
                    "Coccidiose sob controle — fezes líquidas = pata queimada",
                    "Verminose e disbiose no radar — fazer fecais no D14 e D28",
                  ].map((t, i) => (
                    <li key={i} className="flex gap-2">
                      <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>

            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h4 className="font-display font-semibold mb-3">Escala de calo (frigorífico)</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/30">
                  <p className="font-bold text-emerald-600">Escore 0 — Sem calo</p>
                  <p className="text-muted-foreground mt-1">
                    Pata limpa, sem ferida. Meta: ≥ 90% do lote.
                  </p>
                </div>
                <div className="p-3 rounded-md bg-amber-500/10 border border-amber-500/30">
                  <p className="font-bold text-amber-600">Escore 1 — Leve</p>
                  <p className="text-muted-foreground mt-1">
                    Mancha escura ≤ 25% da almofada. Ainda paga cheio.
                  </p>
                </div>
                <div className="p-3 rounded-md bg-destructive/10 border border-destructive/30">
                  <p className="font-bold text-destructive">Escore 2 — Severo</p>
                  <p className="text-muted-foreground mt-1">
                    Lesão &gt; 25%, crosta. DESCLASSIFICA a pata.
                  </p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Fazer inspeção semanal: pegar 20 aves aleatórias, virar a pata, contar escores. Se
                &gt; 5% chegar em escore 2, revisar TUDO acima urgente.
              </p>
            </Card>
          </TabsContent>

          <TabsContent value="vazio" className="mt-4">
            <VazioSanitario />
          </TabsContent>

          <TabsContent value="excelencia" className="mt-4 space-y-3">
            <Card
              className="p-5"
              style={{ background: "var(--gradient-primary)", color: "var(--primary-foreground)" }}
            >
              <h3 className="font-display font-semibold mb-1 flex items-center gap-2">
                <TrendingUp className="h-5 w-5" /> Os 10 fatores para um lote excelente
              </h3>
              <p className="text-sm opacity-90">
                Acompanhe e ajuste DIARIAMENTE. Falhar em 1 só já tira 50–150g do peso final e sobe
                5–10 pontos na CA.
              </p>
            </Card>

            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-3">KPIs alvo (lote de excelência)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground uppercase">
                    <tr className="border-b border-border">
                      <th className="text-left py-2">Indicador</th>
                      <th className="text-right py-2">Excelente</th>
                      <th className="text-right py-2">Aceitável</th>
                      <th className="text-right py-2">Ruim</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { k: "Viabilidade (D42)", e: "≥ 97%", b: "94–97%", r: "< 94%" },
                      { k: "CA real (D42)", e: "≤ 1,55", b: "1,55–1,70", r: "> 1,70" },
                      { k: "Peso médio D42", e: "≥ 3.000g", b: "2.800–3.000g", r: "< 2.800g" },
                      { k: "GPD (ganho/dia)", e: "≥ 72g", b: "65–72g", r: "< 65g" },
                      { k: "IEP (índice eficiência)", e: "≥ 420", b: "380–420", r: "< 380" },
                      { k: "Uniformidade (CV)", e: "≤ 8%", b: "8–12%", r: "> 12%" },
                      { k: "Mortalidade 1ª semana", e: "≤ 0,8%", b: "0,8–1,5%", r: "> 1,5%" },
                      { k: "Refugagem", e: "≤ 1%", b: "1–2%", r: "> 2%" },
                      { k: "Água/Ração (relação)", e: "1,7–1,9", b: "1,6–2,0", r: "fora" },
                      { k: "Amônia (ppm)", e: "≤ 10", b: "10–20", r: "> 20" },
                      { k: "CO₂ (ppm)", e: "≤ 3.000", b: "3.000–5.000", r: "> 5.000" },
                      { k: "Pododermatite (esc. 0-2)", e: "0", b: "1", r: "2" },
                    ].map((m, i) => (
                      <tr key={i} className="border-b border-border/50">
                        <td className="py-2 font-medium">{m.k}</td>
                        <td className="py-2 text-right text-green-600 font-semibold tabular-nums">
                          {m.e}
                        </td>
                        <td className="py-2 text-right tabular-nums">{m.b}</td>
                        <td className="py-2 text-right text-destructive tabular-nums">{m.r}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                <strong>IEP</strong> = (Peso médio kg × Viabilidade %) ÷ (Idade × CA) × 100 —
                métrica integradora que JBS/BRF usa para ranquear granjas.
              </p>
            </Card>

            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-3">
                Checklist diário do operador (5 min)
              </h3>
              <ul className="space-y-2 text-sm">
                {[
                  "Conferir temperatura em 3 pontos (entrada, meio, fundo) e comparar com a meta do dia.",
                  "Olhar comportamento: ave espalhada = conforto; amontoada = frio; ofegante = calor; encostada na parede = corrente de ar.",
                  "Testar vazão de 3 nipples (início, meio, fim da linha) com copo de 60s.",
                  "Verificar altura de nipples e pratos — ajustar se mais de 10% das aves estiver desconfortável.",
                  "Caminhar todo o galpão, retirar mortas e eliminar refugos visíveis.",
                  "Conferir cama: úmida na linha do bebedouro? bater nesse dia.",
                  "Olhar consumo de ração e água (leitura do silo / hidrômetro) e comparar com o dia anterior.",
                  "Programa de luz: confirmar horários no quadro/controlador e brilho do dimmer.",
                  "Ventilação mínima rodando à noite mesmo no frio (evita CO₂ e amônia).",
                  "Anotar tudo no Quiz Diário e fotos no Diário — base para o PDF do lote.",
                ].map((t, i) => (
                  <li key={i} className="flex gap-2">
                    <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-3">
                Janelas críticas (não erre nessas)
              </h3>
              <ul className="space-y-2 text-sm">
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    <strong>Primeiras 24h:</strong> 95% das aves com papo cheio às 6h de alojadas.
                    Sem isso, o lote já nasce ruim.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    <strong>D7:</strong> peso meta 180–210g. Atraso aqui custa 200g no D42.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    <strong>D14:</strong> liberar 100% do galpão e iniciar escuro de 6h.
                    Uniformidade decide aqui.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    <strong>D21–28:</strong> fase de máximo crescimento — qualquer estresse térmico
                    destrói a CA.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    <strong>D35+:</strong> manejo de calor é prioridade absoluta. Aves grandes
                    morrem de hipertermia em 2h.
                  </span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    <strong>Pré-apanha:</strong> jejum de 8–10h, água até 3h antes, luz azul/baixa,
                    cama seca. Erro aqui = condenação no frigorífico.
                  </span>
                </li>
              </ul>
            </Card>
          </TabsContent>

          <TabsContent value="ca" className="mt-4 space-y-3">
            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-2">
                Como calcular a Conversão Alimentar (CA)
              </h3>
              <p className="text-sm text-muted-foreground mb-3">
                CA = Ração consumida (kg) ÷ Peso vivo produzido (kg). Quanto MENOR, melhor.
              </p>
              <div className="space-y-2 text-sm">
                <p>
                  <strong>Exemplo:</strong> 28.000 aves abateram com peso médio de 3,2 kg ={" "}
                  <strong>89.600 kg vivo</strong>.
                </p>
                <p>
                  Consumo total do lote: <strong>156.800 kg</strong> de ração.
                </p>
                <p className="text-lg font-bold text-primary">CA = 156.800 ÷ 89.600 = 1,75</p>
              </div>
            </Card>
            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-3">Metas de CA por idade</h3>
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground uppercase">
                  <tr className="border-b border-border">
                    <th className="text-left py-2">Idade</th>
                    <th className="text-right py-2">CA excelente</th>
                    <th className="text-right py-2">CA bom</th>
                    <th className="text-right py-2">CA ruim</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { i: "21d", e: 1.45, b: 1.55, r: 1.7 },
                    { i: "28d", e: 1.7, b: 1.85, r: 2.0 },
                    { i: "35d", e: 1.85, b: 2.0, r: 2.2 },
                    { i: "42d", e: 1.95, b: 2.15, r: 2.4 },
                  ].map((m, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td className="py-2 font-bold">{m.i}</td>
                      <td className="py-2 text-right text-green-600 font-semibold">{m.e}</td>
                      <td className="py-2 text-right">{m.b}</td>
                      <td className="py-2 text-right text-destructive">{m.r}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
              <h3 className="font-display font-semibold mb-2">Fatores que pioram a CA</h3>
              <ul className="text-sm space-y-1 list-disc list-inside text-muted-foreground">
                <li>Temperatura errada (frio = consumo extra para se aquecer)</li>
                <li>Água com pressão baixa nos nipples</li>
                <li>Densidade alta demais (estresse)</li>
                <li>Cama úmida → coccidiose, perdas</li>
                <li>Atraso na troca de fase de ração</li>
                <li>Iluminação contínua (sem descanso)</li>
                <li>Mortalidade alta (peso que vai embora sem virar carne)</li>
              </ul>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="text-center pt-4">
          <Button asChild variant="outline">
            <Link to="/granja">← Voltar para a Granja</Link>
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

function LoteMetric({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="p-4 min-w-0">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="h-4 w-4 text-primary" />
        {label}
      </div>
      <p className="font-display text-xl font-bold tabular-nums mt-2 break-words">{value}</p>
      <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{hint}</p>
    </Card>
  );
}

function ParamCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card className="p-4" style={{ background: "var(--gradient-surface)" }}>
      <div className="flex items-center gap-2 text-muted-foreground mb-1">
        {icon}
        <span className="text-xs uppercase tracking-wider">{label}</span>
      </div>
      <p className="font-display font-bold text-2xl">{value}</p>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </Card>
  );
}

function EquipCard({ titulo, itens }: { titulo: string; itens: string[] }) {
  return (
    <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
      <h4 className="font-display font-semibold mb-2">{titulo}</h4>
      <ul className="space-y-1.5 text-sm">
        {itens.map((i, idx) => (
          <li key={idx} className="flex gap-2">
            <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
            <span>{i}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ============ VAZIO SANITÁRIO (sem troca de cama) — protocolo profissional ============
type VazioEtapa = { id: string; titulo: string; timing: string; itens: string[] };
const VAZIO_ETAPAS: VazioEtapa[] = [
  {
    id: "pos-carregamento",
    titulo: "1. Imediatamente após o carregamento",
    timing: "Nas primeiras horas após saída do último caminhão",
    itens: [
      "Eliminar refugos restantes e recolher aves mortas — destinar à composteira / rotoacelerador / desidratador",
      "Recolher sobra de ração nos pratinhos (não deixar contaminar a cama)",
      "Pulverizar Colosso (ou similar) — 1 L do produto para 400 L de água — em paredes internas, externas, dog house e onde houver cascudinho",
      "Deixar TODOS os exaustores ligados: facilita subida das penas para a queimada e ajuda a secar a cama",
    ],
  },
  {
    id: "cascoes",
    titulo: "2. Retirar cascões da cama",
    timing: "Antes de qualquer manejo com trator",
    itens: [
      "Retirar cascões das beiradas e partes molhadas da cama",
      "Descartar TUDO na composteira (não jogar de volta na cama)",
    ],
  },
  {
    id: "trator",
    titulo: "3. Manejos com trator",
    timing: "Após retirar os cascões — deixar exaustores ligados e túnel door aberto",
    itens: [
      "Realizar a 1ª queima de penas",
      "1ª batida de cama",
      "2ª batida de cama com no mínimo 1 dia de diferença da primeira",
      "Continuar as batidas até a cama ficar completamente solta e sem cascões",
      "Cascão que não desmanchar na batida → retirar e descartar na composteira",
      "Espalhar o cal sobre a cama até incorporar completamente",
    ],
  },
  {
    id: "durante-trator",
    titulo: "4. Enquanto o trator trabalha",
    timing: "Em paralelo — aproveitar o tempo",
    itens: [
      "Lavar comedouros infantis e divisórias",
      "Limpeza completa dos fornos, portaria, sala de painel e caixas de ração",
      "Recolher e descartar todo o lixo do galpão e arredores",
    ],
  },
  {
    id: "pos-batidas",
    titulo: "5. Após término das batidas de cama",
    timing: "Cama pronta, solta e nivelada",
    itens: [
      "Vassourar e assoprar TODOS os equipamentos: linhas e barras de nipples, comedouros, reguladores, fiação, inlets, muretas e cortinas",
      "Lavar placas evaporativas, dog house e túnel door / cortina",
      "Lavar exaustores por dentro e por fora",
      "A CADA 2 LOTES: incluir lavagem do silo de ração",
      "Realizar a 2ª queima de penas",
    ],
  },
  {
    id: "nebulizacao",
    titulo: "6. Após a 2ª queima — nebulizações",
    timing: "Aviário pronto para desinfecção química",
    itens: [
      "Colocar divisórias e comedouros infantis dentro do aviário para serem desinfetados junto",
      "Nebulização com FORMOL: 2 galões do produto para 300 L de água — deixar 1 ou 2 exaustores ligados para o produto cair sobre equipamento e cama",
      "Após nebulizar: desligar todos os exaustores, fechar portas e entradas de ar",
      "Manter aviário LACRADO por no mínimo 12h e no máximo 24h",
      "Nebulização com AVT 450: 1 L para 300 L de água — mesmo procedimento (1-2 exaustores ligados)",
      "Após AVT: lacrar novamente por 12–24h",
    ],
  },
  {
    id: "pre-alojamento",
    titulo: "7. Três a quatro dias antes do alojamento",
    timing: "Reta final antes de receber o pintinho",
    itens: [
      "Pulverizar VETANCID sobre a cama com atomizador, na dosagem recomendada pelo extensionista/sanitarista",
      "Lacrar o aviário por pelo menos 36h",
      "Trocar o cal dos pedilúvios (entradas do galpão)",
    ],
  },
];

function VazioSanitario() {
  const storageKey = "manejo:vazioSanitario:checks";
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setChecks(JSON.parse(raw));
    } catch {
      /* falha de armazenamento/leitura ignorada de propósito: a tela segue sem esse dado */
    }
  }, []);

  const toggle = (key: string) => {
    setChecks((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (typeof window !== "undefined") localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  };
  const reset = () => {
    setChecks({});
    if (typeof window !== "undefined") localStorage.removeItem(storageKey);
  };

  const total = VAZIO_ETAPAS.reduce((s, e) => s + e.itens.length, 0);
  const feitos = Object.values(checks).filter(Boolean).length;
  const pct = total > 0 ? Math.round((feitos / total) * 100) : 0;

  return (
    <div className="space-y-4">
      <Card
        className="p-5"
        style={{ background: "var(--gradient-primary)", color: "var(--primary-foreground)" }}
      >
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="font-display font-semibold text-lg flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" /> Vazio Sanitário (sem troca de cama)
            </h3>
            <p className="text-sm opacity-90 mt-1">
              Protocolo completo do diário de bordo. Marcar cada item — persistido no aparelho. Um
              vazio bem feito reduz mortalidade da 1ª semana em até 60% e melhora a CA em 5–8
              pontos.
            </p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-display font-bold tabular-nums">{pct}%</p>
            <p className="text-xs opacity-80">
              {feitos} / {total} itens
            </p>
          </div>
        </div>
      </Card>

      {VAZIO_ETAPAS.map((etapa) => {
        const doneItens = etapa.itens.filter((_, i) => checks[`${etapa.id}:${i}`]).length;
        return (
          <Card key={etapa.id} className="p-5" style={{ background: "var(--gradient-surface)" }}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h4 className="font-display font-semibold">{etapa.titulo}</h4>
                <p className="text-xs text-muted-foreground mt-0.5">{etapa.timing}</p>
              </div>
              <Badge
                variant={doneItens === etapa.itens.length ? "default" : "outline"}
                className="tabular-nums shrink-0"
              >
                {doneItens}/{etapa.itens.length}
              </Badge>
            </div>
            <ul className="space-y-2">
              {etapa.itens.map((item, i) => {
                const key = `${etapa.id}:${i}`;
                const done = !!checks[key];
                return (
                  <li key={i} className="flex gap-3 items-start">
                    <Checkbox
                      id={key}
                      checked={done}
                      onCheckedChange={() => toggle(key)}
                      className="mt-0.5"
                    />
                    <label
                      htmlFor={key}
                      className={`text-sm cursor-pointer flex-1 ${done ? "line-through text-muted-foreground" : ""}`}
                    >
                      {item}
                    </label>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}

      <Card className="p-5" style={{ background: "var(--gradient-surface)" }}>
        <h4 className="font-display font-semibold mb-3">
          Diluições e dosagens (referência rápida)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground uppercase">
              <tr className="border-b border-border">
                <th className="text-left py-2">Produto</th>
                <th className="text-left py-2 pl-3">Uso</th>
                <th className="text-left py-2 pl-3">Diluição</th>
                <th className="text-left py-2 pl-3">Aplicação</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/50">
                <td className="py-2 font-medium">Colosso</td>
                <td className="py-2 pl-3">Cascudinho (paredes, dog house)</td>
                <td className="py-2 pl-3 font-mono">1 L / 400 L água</td>
                <td className="py-2 pl-3">Pulverização</td>
              </tr>
              <tr className="border-b border-border/50">
                <td className="py-2 font-medium">Formol</td>
                <td className="py-2 pl-3">Desinfecção geral</td>
                <td className="py-2 pl-3 font-mono">2 galões / 300 L água</td>
                <td className="py-2 pl-3">Nebulização · lacrar 12–24h</td>
              </tr>
              <tr className="border-b border-border/50">
                <td className="py-2 font-medium">AVT 450</td>
                <td className="py-2 pl-3">Desinfecção sequencial</td>
                <td className="py-2 pl-3 font-mono">1 L / 300 L água</td>
                <td className="py-2 pl-3">Nebulização · lacrar 12–24h</td>
              </tr>
              <tr className="border-b border-border/50">
                <td className="py-2 font-medium">Vetancid</td>
                <td className="py-2 pl-3">Tratamento da cama</td>
                <td className="py-2 pl-3 font-mono">Conforme sanitarista</td>
                <td className="py-2 pl-3">Atomizador · lacrar 36h</td>
              </tr>
              <tr className="border-b border-border/50">
                <td className="py-2 font-medium">Cal virgem</td>
                <td className="py-2 pl-3">Cama + pedilúvios</td>
                <td className="py-2 pl-3 font-mono">Espalhar até incorporar</td>
                <td className="py-2 pl-3">Trocar cal do pedilúvio</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="mt-4 p-3 rounded-md bg-amber-500/10 border border-amber-500/30 text-sm">
          <strong>Segurança:</strong> formol e AVT são irritantes respiratórios. Usar máscara com
          filtro, luva e óculos. Nunca entrar no galpão lacrado — abrir e ventilar pelo menos 2h
          antes de retornar.
        </div>
      </Card>

      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={reset} disabled={feitos === 0}>
          Zerar checklist para o próximo vazio
        </Button>
      </div>
    </div>
  );
}
