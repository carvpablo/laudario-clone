import type { TemplateDefinition } from "../engine/types";

export const usTireoide: TemplateDefinition = {
  slug: "us-tireoide",
  title: "Ultrassonografia da Tireoide",
  modality: "US",
  version: 1,
  schema: {
    sections: [
      {
        id: "glandula",
        title: "Glândula",
        fields: [
          {
            id: "contornos",
            type: "select",
            label: "Contornos",
            options: ["regulares", "lobulados", "irregulares"],
            default: "regulares",
          },
          {
            id: "ecotextura",
            type: "select",
            label: "Ecotextura",
            options: [
              { value: "homogenea", label: "Homogênea", text: "homogênea" },
              { value: "heterogenea", label: "Heterogênea", text: "heterogênea" },
            ],
            default: "homogenea",
          },
          {
            id: "ecogenicidade",
            type: "select",
            label: "Ecogenicidade",
            options: [
              { value: "normal", label: "Normal", text: "preservada" },
              { value: "reduzida", label: "Reduzida", text: "difusamente reduzida" },
            ],
            default: "normal",
          },
          {
            id: "istmo",
            type: "number",
            label: "Espessura do istmo",
            unit: "cm",
            min: 0,
            max: 3,
            step: 0.01,
            warnIfGreaterThan: 1,
            required: true,
          },
        ],
      },
      {
        id: "lobo_direito",
        title: "Lobo Direito",
        fields: [
          { id: "ld_comprimento", type: "number", label: "Longitudinal", unit: "cm", min: 0.5, max: 12, warnIfGreaterThan: 8, step: 0.1, required: true },
          { id: "ld_largura", type: "number", label: "Transverso", unit: "cm", min: 0.3, max: 8, warnIfGreaterThan: 4, step: 0.1, required: true },
          { id: "ld_espessura", type: "number", label: "Anteroposterior", unit: "cm", min: 0.3, max: 8, warnIfGreaterThan: 4, step: 0.1, required: true },
        ],
      },
      {
        id: "lobo_esquerdo",
        title: "Lobo Esquerdo",
        fields: [
          { id: "le_comprimento", type: "number", label: "Longitudinal", unit: "cm", min: 0.5, max: 12, warnIfGreaterThan: 8, step: 0.1, required: true },
          { id: "le_largura", type: "number", label: "Transverso", unit: "cm", min: 0.3, max: 8, warnIfGreaterThan: 4, step: 0.1, required: true },
          { id: "le_espessura", type: "number", label: "Anteroposterior", unit: "cm", min: 0.3, max: 8, warnIfGreaterThan: 4, step: 0.1, required: true },
        ],
      },
      {
        id: "nodulos_sec",
        title: "Nódulos",
        fields: [
          {
            id: "nodulos",
            type: "repeater",
            label: "Nódulos",
            itemLabel: "Nódulo",
            maxItems: 15,
            fields: [
              {
                id: "localizacao",
                type: "select",
                label: "Localização",
                width: 2,
                options: [
                  "terço superior do lobo direito",
                  "terço médio do lobo direito",
                  "terço inferior do lobo direito",
                  "istmo",
                  "terço superior do lobo esquerdo",
                  "terço médio do lobo esquerdo",
                  "terço inferior do lobo esquerdo",
                ],
                required: true,
              },
              {
                id: "composicao",
                type: "select",
                label: "Composição",
                width: 2,
                required: true,
                options: [
                  { value: "cystic", label: "Cístico / quase totalmente cístico (0)", text: "cístico" },
                  { value: "spongiform", label: "Espongiforme (0)", text: "espongiforme" },
                  { value: "mixed", label: "Misto sólido-cístico (1)", text: "misto (sólido-cístico)" },
                  { value: "solid", label: "Sólido / quase totalmente sólido (2)", text: "sólido" },
                ],
              },
              {
                id: "ecogenicidade",
                type: "select",
                label: "Ecogenicidade",
                width: 2,
                required: true,
                options: [
                  { value: "anechoic", label: "Anecoico (0)", text: "anecoico" },
                  { value: "hyperechoic", label: "Hiperecoico (1)", text: "hiperecoico" },
                  { value: "isoechoic", label: "Isoecoico (1)", text: "isoecoico" },
                  { value: "hypoechoic", label: "Hipoecoico (2)", text: "hipoecoico" },
                  { value: "very_hypoechoic", label: "Muito hipoecoico (3)", text: "muito hipoecoico" },
                ],
              },
              {
                id: "forma",
                type: "select",
                label: "Forma",
                width: 2,
                required: true,
                default: "wider",
                options: [
                  { value: "wider", label: "Mais largo que alto (0)", text: "mais largo que alto" },
                  { value: "taller", label: "Mais alto que largo (3)", text: "mais alto que largo" },
                ],
              },
              {
                id: "margens",
                type: "select",
                label: "Margens",
                width: 2,
                required: true,
                default: "smooth",
                options: [
                  { value: "smooth", label: "Lisas (0)", text: "lisas" },
                  { value: "ill_defined", label: "Mal definidas (0)", text: "mal definidas" },
                  { value: "lobulated_irregular", label: "Lobuladas / irregulares (2)", text: "lobuladas/irregulares" },
                  { value: "extrathyroidal", label: "Extensão extratireoidiana (3)", text: "com extensão extratireoidiana" },
                ],
              },
              {
                id: "focos",
                type: "multiselect",
                label: "Focos ecogênicos",
                width: 2,
                default: ["none"],
                options: [
                  { value: "none", label: "Nenhum (0)", text: "sem focos ecogênicos" },
                  { value: "comet_tail", label: "Artefato em cauda de cometa (0)", text: "com artefatos em cauda de cometa" },
                  { value: "macrocalcifications", label: "Macrocalcificações (1)", text: "com macrocalcificações" },
                  { value: "peripheral", label: "Calcificações periféricas (2)", text: "com calcificações periféricas" },
                  { value: "punctate", label: "Focos ecogênicos puntiformes (3)", text: "com focos ecogênicos puntiformes" },
                ],
              },
              { id: "d1", type: "number", label: "Diâmetro 1", unit: "cm", min: 0.1, max: 10, warnIfGreaterThan: 6, step: 0.1, required: true },
              { id: "d2", type: "number", label: "Diâmetro 2", unit: "cm", min: 0.1, max: 10, warnIfGreaterThan: 6, step: 0.1, required: true },
              { id: "d3", type: "number", label: "Diâmetro 3", unit: "cm", min: 0.1, max: 10, warnIfGreaterThan: 6, step: 0.1, required: true },
            ],
          },
        ],
      },
      {
        id: "outros",
        title: "Linfonodos e observações",
        fields: [
          {
            id: "linfonodos",
            type: "select",
            label: "Linfonodos cervicais",
            options: [
              { value: "normal", label: "Sem alterações" },
              { value: "alterado", label: "Com alterações (descrever)" },
            ],
            default: "normal",
          },
          {
            id: "linfonodos_desc",
            type: "textarea",
            label: "Descrição dos linfonodos",
            width: 4,
            required: true,
            showIf: { field: "linfonodos", op: "eq", value: "alterado" },
          },
          { id: "observacoes", type: "textarea", label: "Observações", width: 4 },
        ],
      },
    ],
    itemCalculations: {
      nodulos: [
        { id: "maxDiam", fn: "max", args: { values: ["d1", "d2", "d3"] }, label: "Maior diâmetro" },
        {
          id: "tirads",
          fn: "tirads",
          label: "ACR TI-RADS",
          args: {
            composition: "composicao",
            echogenicity: "ecogenicidade",
            shape: "forma",
            margin: "margens",
            foci: "focos",
            maxDiameter: "calc.maxDiam",
          },
        },
      ],
    },
    calculations: [
      { id: "ld_volume", fn: "ellipsoidVolume", label: "Volume LD", args: { a: "ld_comprimento", b: "ld_largura", c: "ld_espessura" } },
      { id: "le_volume", fn: "ellipsoidVolume", label: "Volume LE", args: { a: "le_comprimento", b: "le_largura", c: "le_espessura" } },
      { id: "total_volume", fn: "sum", label: "Volume total", args: { values: ["calc.ld_volume", "calc.le_volume"] } },
    ],
  },
  textRules: {
    sections: [
      {
        title: "Técnica",
        blocks: [{ text: "Exame realizado com transdutor linear de alta frequência." }],
      },
      {
        title: "Análise",
        blocks: [
          {
            text: "Tireoide em topografia habitual, de contornos {{contornos}}, ecotextura {{ecotextura}} e ecogenicidade {{ecogenicidade}}.",
          },
          {
            text: "Lobo direito medindo {{ld_comprimento}} x {{ld_largura}} x {{ld_espessura}} cm, com volume estimado de {{calc.ld_volume}} cm³.",
          },
          {
            text: "Lobo esquerdo medindo {{le_comprimento}} x {{le_largura}} x {{le_espessura}} cm, com volume estimado de {{calc.le_volume}} cm³.",
          },
          { text: "Istmo com espessura de {{istmo}} cm." },
          { text: "Volume glandular total estimado em {{calc.total_volume}} cm³." },
          {
            forEach: "nodulos",
            intro: "Presença de nódulo(s) com as seguintes características:",
            item: "Nódulo {{index}}: no {{localizacao}}, {{composicao}}, {{ecogenicidade}}, {{forma}}, de margens {{margens}}, {{focos}}, medindo {{d1}} x {{d2}} x {{d3}} cm (ACR TI-RADS {{calc.tirads}}).",
            empty: "Não foram identificados nódulos tireoidianos.",
          },
          {
            when: { field: "linfonodos", op: "eq", value: "normal" },
            text: "Não foram identificadas linfonodomegalias cervicais com características suspeitas.",
          },
          { when: { field: "linfonodos", op: "eq", value: "alterado" }, text: "{{linfonodos_desc}}" },
          { when: { field: "observacoes", op: "filled" }, text: "{{observacoes}}" },
        ],
      },
    ],
    conclusion: [
      {
        when: {
          any: [
            { all: [{ field: "$patient_sex", op: "eq", value: "F" }, { field: "calc.total_volume", op: "gt", value: 18 }] },
            { all: [{ field: "$patient_sex", op: "eq", value: "M" }, { field: "calc.total_volume", op: "gt", value: 25 }] },
          ],
        },
        text: "Aumento do volume tireoidiano ({{calc.total_volume}} cm³).",
      },
      {
        when: { any: [{ field: "ecotextura", op: "eq", value: "heterogenea" }, { field: "ecogenicidade", op: "eq", value: "reduzida" }] },
        text: "Alteração difusa do parênquima tireoidiano — correlacionar com dados clínicos e laboratoriais.",
      },
      {
        forEach: "nodulos",
        item: "Nódulo {{index}} ({{localizacao}}, maior diâmetro {{calc.maxDiam}} cm): ACR TI-RADS {{calc.tirads}} — {{calc.tirads.details}}",
      },
      {
        when: { field: "linfonodos", op: "eq", value: "alterado" },
        text: "Linfonodos cervicais com alterações, conforme descrito.",
      },
    ],
    conclusionFallback: "Tireoide de dimensões e aspecto ecográfico dentro dos limites da normalidade.",
  },
};
