import type { TemplateDefinition } from "../engine/types";

export const usMama: TemplateDefinition = {
  slug: "us-mama",
  title: "Ultrassonografia das Mamas",
  modality: "US",
  version: 1,
  schema: {
    sections: [
      {
        id: "geral",
        title: "Aspecto geral",
        fields: [
          {
            id: "composicao",
            type: "select",
            label: "Composição tecidual",
            width: 2,
            default: "b",
            options: [
              { value: "a", label: "Homogênea — predominantemente adiposa", text: "homogênea, com predomínio de tecido adiposo" },
              { value: "b", label: "Homogênea — fibroglandular", text: "homogênea, com predomínio de tecido fibroglandular" },
              { value: "c", label: "Heterogênea", text: "heterogênea" },
            ],
          },
          {
            id: "pele",
            type: "select",
            label: "Pele e subcutâneo",
            width: 2,
            default: "normal",
            options: [
              { value: "normal", label: "Sem alterações" },
              { value: "espessada", label: "Espessamento cutâneo" },
            ],
          },
        ],
      },
      {
        id: "achados",
        title: "Nódulos / massas",
        fields: [
          {
            id: "nodulos",
            type: "repeater",
            label: "Nódulos",
            itemLabel: "Nódulo",
            maxItems: 15,
            fields: [
              {
                id: "mama",
                type: "select",
                label: "Mama",
                required: true,
                options: [
                  { value: "direita", label: "Direita", text: "direita" },
                  { value: "esquerda", label: "Esquerda", text: "esquerda" },
                ],
              },
              {
                id: "hora",
                type: "select",
                label: "Localização (horário)",
                required: true,
                options: Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}h`, text: `${i + 1} horas` })),
              },
              { id: "dist_papila", type: "number", label: "Distância da papila", unit: "cm", min: 0, max: 20, warnIfGreaterThan: 15, step: 0.1 },
              {
                id: "forma",
                type: "select",
                label: "Forma",
                required: true,
                options: [
                  { value: "oval", label: "Oval", text: "oval" },
                  { value: "round", label: "Redonda", text: "redondo" },
                  { value: "irregular", label: "Irregular", text: "irregular" },
                ],
              },
              {
                id: "orientacao",
                type: "select",
                label: "Orientação",
                required: true,
                default: "parallel",
                options: [
                  { value: "parallel", label: "Paralela", text: "paralelo à pele" },
                  { value: "not_parallel", label: "Não paralela", text: "não paralelo à pele" },
                ],
              },
              {
                id: "margens",
                type: "select",
                label: "Margens",
                required: true,
                options: [
                  { value: "circumscribed", label: "Circunscritas", text: "circunscritas" },
                  { value: "indistinct", label: "Indistintas", text: "indistintas" },
                  { value: "angular", label: "Angulares", text: "angulares" },
                  { value: "microlobulated", label: "Microlobuladas", text: "microlobuladas" },
                  { value: "spiculated", label: "Espiculadas", text: "espiculadas" },
                ],
              },
              {
                id: "eco",
                type: "select",
                label: "Padrão de eco",
                required: true,
                options: [
                  { value: "anechoic", label: "Anecoico", text: "anecoico" },
                  { value: "hyperechoic", label: "Hiperecoico", text: "hiperecoico" },
                  { value: "complex", label: "Complexo cístico-sólido", text: "complexo cístico-sólido" },
                  { value: "hypoechoic", label: "Hipoecoico", text: "hipoecoico" },
                  { value: "isoechoic", label: "Isoecoico", text: "isoecoico" },
                  { value: "heterogeneous", label: "Heterogêneo", text: "heterogêneo" },
                ],
              },
              {
                id: "posterior",
                type: "select",
                label: "Achados posteriores",
                default: "none",
                options: [
                  { value: "none", label: "Sem alterações", text: "sem alterações acústicas posteriores" },
                  { value: "enhancement", label: "Reforço", text: "com reforço acústico posterior" },
                  { value: "shadowing", label: "Sombra", text: "com sombra acústica posterior" },
                  { value: "combined", label: "Padrão combinado", text: "com padrão acústico posterior combinado" },
                ],
              },
              { id: "d1", type: "number", label: "Diâmetro 1", unit: "cm", min: 0.1, max: 15, warnIfGreaterThan: 8, step: 0.1, required: true },
              { id: "d2", type: "number", label: "Diâmetro 2", unit: "cm", min: 0.1, max: 15, warnIfGreaterThan: 8, step: 0.1, required: true },
              { id: "d3", type: "number", label: "Diâmetro 3", unit: "cm", min: 0.1, max: 15, warnIfGreaterThan: 8, step: 0.1 },
            ],
          },
        ],
      },
      {
        id: "axilas",
        title: "Axilas e conclusão",
        fields: [
          {
            id: "axilas",
            type: "select",
            label: "Regiões axilares",
            width: 2,
            default: "normal",
            options: [
              { value: "normal", label: "Sem alterações" },
              { value: "alterado", label: "Linfonodos alterados (descrever)" },
            ],
          },
          {
            id: "axilas_desc",
            type: "textarea",
            label: "Descrição axilar",
            width: 4,
            required: true,
            showIf: { field: "axilas", op: "eq", value: "alterado" },
          },
          {
            id: "birads_final",
            type: "select",
            label: "Categoria BI-RADS® final (decisão médica)",
            width: 2,
            required: true,
            help: "A sugestão automática por nódulo aparece no painel de cálculos; a categoria final é sempre definida pelo médico.",
            options: [
              { value: "0", label: "0 — Inconclusivo" },
              { value: "1", label: "1 — Negativo" },
              { value: "2", label: "2 — Achado benigno" },
              { value: "3", label: "3 — Provavelmente benigno" },
              { value: "4A", label: "4A — Baixa suspeita" },
              { value: "4B", label: "4B — Moderada suspeita" },
              { value: "4C", label: "4C — Alta suspeita" },
              { value: "5", label: "5 — Altamente sugestivo de malignidade" },
              { value: "6", label: "6 — Malignidade comprovada" },
            ],
          },
          { id: "observacoes", type: "textarea", label: "Observações", width: 4 },
        ],
      },
    ],
    itemCalculations: {
      nodulos: [
        { id: "birads", fn: "birads", label: "BI-RADS sugerido", args: { shape: "forma", orientation: "orientacao", margin: "margens", echo: "eco" } },
      ],
    },
  },
  textRules: {
    sections: [
      { title: "Técnica", blocks: [{ text: "Exame realizado com transdutor linear de alta frequência, com varredura radial e antirradial de ambas as mamas e regiões axilares." }] },
      {
        title: "Análise",
        blocks: [
          { text: "Mamas de ecotextura {{composicao}}." },
          { when: { field: "pele", op: "eq", value: "normal" }, text: "Pele e tecido subcutâneo sem alterações." },
          { when: { field: "pele", op: "eq", value: "espessada" }, text: "Espessamento cutâneo." },
          {
            forEach: "nodulos",
            item: "Nódulo {{index}} na mama {{mama}}, às {{hora}}[[, a {{dist_papila}} cm da papila]]: {{forma}}, {{orientacao}}, de margens {{margens}}, {{eco}}, {{posterior}}, medindo {{d1}} x {{d2}}[[ x {{d3}}]] cm.",
            empty: "Não foram identificados nódulos sólidos ou císticos.",
          },
          { when: { field: "axilas", op: "eq", value: "normal" }, text: "Regiões axilares sem linfonodomegalias de aspecto suspeito." },
          { when: { field: "axilas", op: "eq", value: "alterado" }, text: "{{axilas_desc}}" },
          { when: { field: "observacoes", op: "filled" }, text: "{{observacoes}}" },
        ],
      },
    ],
    conclusion: [
      { when: { field: "nodulos", op: "count_gt", value: 0 }, text: "Nódulo(s) mamário(s) conforme descrito." },
      { when: { field: "birads_final", op: "filled" }, text: "Categoria BI-RADS® {{birads_final}}." },
      { when: { field: "birads_final", op: "eq", value: "0" }, text: "Recomenda-se avaliação adicional por imagem." },
      { when: { field: "birads_final", op: "in", value: ["1", "2"] }, text: "Recomenda-se seguimento de rotina conforme faixa etária." },
      { when: { field: "birads_final", op: "eq", value: "3" }, text: "Recomenda-se controle ultrassonográfico em 6 meses." },
      { when: { field: "birads_final", op: "in", value: ["4A", "4B", "4C", "5"] }, text: "Recomenda-se avaliação histopatológica." },
    ],
    conclusionFallback: "Exame ultrassonográfico das mamas sem alterações significativas.",
  },
};
