import type { TemplateDefinition } from "../engine/types";

export const usObstetrico: TemplateDefinition = {
  slug: "us-obstetrico",
  title: "Ultrassonografia Obstétrica (2º/3º trimestre)",
  modality: "US",
  version: 1,
  schema: {
    sections: [
      {
        id: "dados",
        title: "Dados clínicos",
        fields: [
          { id: "dum", type: "date", label: "DUM (data da última menstruação)", width: 2, help: "Opcional — usada para IG cronológica e DPP." },
        ],
      },
      {
        id: "feto",
        title: "Feto",
        fields: [
          {
            id: "situacao",
            type: "select",
            label: "Situação",
            default: "longitudinal",
            options: ["longitudinal", "transversa", "oblíqua"],
          },
          {
            id: "apresentacao",
            type: "select",
            label: "Apresentação",
            default: "cefalica",
            options: [
              { value: "cefalica", label: "Cefálica", text: "cefálica" },
              { value: "pelvica", label: "Pélvica", text: "pélvica" },
              { value: "cormica", label: "Córmica", text: "córmica" },
            ],
          },
          {
            id: "dorso",
            type: "select",
            label: "Dorso",
            options: ["anterior", "posterior", "à direita", "à esquerda"],
          },
          {
            id: "bcf",
            type: "number",
            label: "BCF",
            unit: "bpm",
            min: 40,
            max: 260,
            warnIfGreaterThan: 180,
            warnIfLessThan: 100,
            decimals: 0,
            required: true,
          },
          {
            id: "movimentos",
            type: "select",
            label: "Movimentos fetais",
            default: "presentes",
            options: ["presentes", "não observados durante o exame"],
          },
        ],
      },
      {
        id: "biometria",
        title: "Biometria fetal",
        fields: [
          { id: "dbp", type: "number", label: "DBP", unit: "cm", min: 1, max: 12, warnIfGreaterThan: 10.5, step: 0.1, required: true },
          { id: "cc", type: "number", label: "CC", unit: "cm", min: 5, max: 40, warnIfGreaterThan: 38, step: 0.1, required: true },
          { id: "ca", type: "number", label: "CA", unit: "cm", min: 4, max: 45, warnIfGreaterThan: 40, step: 0.1, required: true },
          { id: "cf", type: "number", label: "CF", unit: "cm", min: 0.5, max: 9, warnIfGreaterThan: 8.2, step: 0.1, required: true },
        ],
      },
      {
        id: "anexos",
        title: "Placenta e líquido amniótico",
        fields: [
          {
            id: "placenta_loc",
            type: "select",
            label: "Placenta",
            default: "anterior",
            options: ["anterior", "posterior", "fúndica", "lateral direita", "lateral esquerda", "prévia"],
          },
          {
            id: "placenta_grau",
            type: "select",
            label: "Grau (Grannum)",
            default: "I",
            options: ["0", "I", "II", "III"],
          },
          { id: "ila", type: "number", label: "ILA", unit: "cm", min: 0, max: 50, warnIfGreaterThan: 30, step: 0.1, help: "Índice de líquido amniótico." },
          { id: "observacoes", type: "textarea", label: "Observações", width: 4 },
        ],
      },
    ],
    calculations: [
      { id: "peso", fn: "hadlockEfw", label: "Peso fetal estimado (Hadlock)", args: { bpd: "dbp", hc: "cc", ac: "ca", fl: "cf" } },
      { id: "ig_bio", fn: "hadlockGa", label: "IG pela biometria (Hadlock)", args: { bpd: "dbp", hc: "cc", ac: "ca", fl: "cf" } },
      { id: "ig_dum", fn: "gaFromLmp", label: "IG pela DUM", args: { lmp: "dum", examDate: "$exam_date" } },
      { id: "dpp", fn: "dueDate", label: "DPP (pela DUM)", args: { lmp: "dum" } },
      { id: "dif_ig", fn: "diffWeeks", label: "Diferença biometria × DUM (semanas)", args: { a: "calc.ig_bio", b: "calc.ig_dum" } },
    ],
  },
  textRules: {
    sections: [
      { title: "Técnica", blocks: [{ text: "Exame realizado por via abdominal com transdutor convexo multifrequencial." }] },
      {
        title: "Análise",
        blocks: [
          { text: "Feto único, em situação {{situacao}}, apresentação {{apresentacao}}[[, com dorso {{dorso}}]]." },
          { text: "Batimentos cardíacos fetais presentes e rítmicos, com frequência de {{bcf}} bpm. Movimentos fetais {{movimentos}}." },
          { text: "Biometria fetal: DBP {{dbp}} cm, CC {{cc}} cm, CA {{ca}} cm, CF {{cf}} cm." },
          { text: "Peso fetal estimado (Hadlock): {{calc.peso}} g." },
          { text: "Placenta de inserção {{placenta_loc}}, grau {{placenta_grau}} de Grannum." },
          { when: { field: "ila", op: "filled" }, text: "Líquido amniótico com ILA de {{ila}} cm." },
          { when: { field: "ila", op: "empty" }, text: "Líquido amniótico em quantidade subjetivamente normal." },
          { when: { field: "observacoes", op: "filled" }, text: "{{observacoes}}" },
        ],
      },
    ],
    conclusion: [
      { text: "Gestação tópica, feto único e vivo, em apresentação {{apresentacao}}." },
      { text: "Idade gestacional pela biometria (Hadlock): {{calc.ig_bio}}." },
      { when: { field: "dum", op: "filled" }, text: "Idade gestacional pela DUM: {{calc.ig_dum}} (DPP {{calc.dpp}})." },
      {
        when: { all: [{ field: "calc.dif_ig", op: "gte", value: -2 }, { field: "calc.dif_ig", op: "lte", value: 2 }] },
        text: "Biometria compatível com a idade gestacional cronológica.",
      },
      {
        when: { any: [{ field: "calc.dif_ig", op: "lt", value: -2 }, { field: "calc.dif_ig", op: "gt", value: 2 }] },
        text: "Biometria com discrepância de {{calc.dif_ig}} semanas em relação à DUM — correlacionar clinicamente.",
      },
      { text: "Peso fetal estimado: {{calc.peso}} g." },
      { when: { field: "ila", op: "lt", value: 5 }, text: "Oligoâmnio (ILA < 5 cm)." },
      { when: { field: "ila", op: "gt", value: 25 }, text: "Polidrâmnio (ILA > 25 cm)." },
      { when: { field: "placenta_loc", op: "eq", value: "prévia" }, text: "Placenta prévia." },
    ],
  },
};
