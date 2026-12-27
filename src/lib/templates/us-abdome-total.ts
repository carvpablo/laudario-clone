import type { TemplateDefinition } from "../engine/types";

export const usAbdomeTotal: TemplateDefinition = {
  slug: "us-abdome-total",
  title: "Ultrassonografia do Abdome Total",
  modality: "US",
  version: 1,
  schema: {
    sections: [
      {
        id: "figado",
        title: "Fígado e vias biliares",
        fields: [
          {
            id: "figado_dim",
            type: "select",
            label: "Dimensões do fígado",
            default: "normal",
            options: [
              { value: "normal", label: "Normais", text: "dimensões normais" },
              { value: "aumentado", label: "Aumentadas", text: "dimensões aumentadas" },
            ],
          },
          {
            id: "figado_eco",
            type: "select",
            label: "Ecogenicidade hepática",
            default: "normal",
            options: [
              { value: "normal", label: "Normal", text: "ecotextura homogênea e ecogenicidade preservada" },
              { value: "esteatose1", label: "Esteatose grau I", text: "aumento difuso e leve da ecogenicidade" },
              { value: "esteatose2", label: "Esteatose grau II", text: "aumento difuso e moderado da ecogenicidade, com atenuação parcial do feixe acústico" },
              { value: "esteatose3", label: "Esteatose grau III", text: "aumento difuso e acentuado da ecogenicidade, com acentuada atenuação do feixe acústico" },
            ],
          },
          {
            id: "vesicula",
            type: "select",
            label: "Vesícula biliar",
            default: "normal",
            options: [
              { value: "normal", label: "Normal" },
              { value: "litiase", label: "Colelitíase" },
              { value: "ausente", label: "Ausente (colecistectomia)" },
            ],
          },
          { id: "calculo_maior", type: "number", label: "Maior cálculo", unit: "cm", min: 0.1, max: 6, warnIfGreaterThan: 4, step: 0.1, showIf: { field: "vesicula", op: "eq", value: "litiase" } },
          {
            id: "vias_biliares",
            type: "select",
            label: "Vias biliares",
            default: "normal",
            options: [
              { value: "normal", label: "Sem dilatação" },
              { value: "dilatadas", label: "Dilatadas" },
            ],
          },
        ],
      },
      {
        id: "pancreas_baco",
        title: "Pâncreas, baço e aorta",
        fields: [
          {
            id: "pancreas",
            type: "select",
            label: "Pâncreas",
            default: "normal",
            options: [
              { value: "normal", label: "Normal" },
              { value: "parcial", label: "Parcialmente visualizado (gases)" },
            ],
          },
          { id: "baco", type: "number", label: "Baço (eixo longitudinal)", unit: "cm", min: 3, max: 30, warnIfGreaterThan: 20, step: 0.1 },
          {
            id: "aorta",
            type: "select",
            label: "Aorta abdominal",
            default: "normal",
            options: [
              { value: "normal", label: "Calibre normal" },
              { value: "ectasia", label: "Ectasiada" },
            ],
          },
        ],
      },
      {
        id: "rins",
        title: "Rins e bexiga",
        fields: [
          { id: "rd", type: "number", label: "Rim direito", unit: "cm", min: 3, max: 18, warnIfGreaterThan: 14, step: 0.1, required: true },
          { id: "re", type: "number", label: "Rim esquerdo", unit: "cm", min: 3, max: 18, warnIfGreaterThan: 14, step: 0.1, required: true },
          {
            id: "rins_achados",
            type: "multiselect",
            label: "Achados renais",
            width: 2,
            default: [],
            options: [
              { value: "litiase_d", label: "Litíase à direita", text: "imagem calculosa no rim direito" },
              { value: "litiase_e", label: "Litíase à esquerda", text: "imagem calculosa no rim esquerdo" },
              { value: "cisto_d", label: "Cisto simples à direita", text: "cisto cortical simples no rim direito" },
              { value: "cisto_e", label: "Cisto simples à esquerda", text: "cisto cortical simples no rim esquerdo" },
              { value: "hidro_d", label: "Hidronefrose à direita", text: "dilatação pielocalicinal à direita" },
              { value: "hidro_e", label: "Hidronefrose à esquerda", text: "dilatação pielocalicinal à esquerda" },
            ],
          },
          {
            id: "bexiga",
            type: "select",
            label: "Bexiga",
            default: "normal",
            options: [
              { value: "normal", label: "Normal" },
              { value: "vazia", label: "Pouco repleta" },
            ],
          },
          {
            id: "liquido",
            type: "select",
            label: "Líquido livre",
            default: "ausente",
            options: [
              { value: "ausente", label: "Ausente" },
              { value: "presente", label: "Presente" },
            ],
          },
          { id: "observacoes", type: "textarea", label: "Observações", width: 4 },
        ],
      },
    ],
  },
  textRules: {
    sections: [
      { title: "Técnica", blocks: [{ text: "Exame realizado com transdutor convexo multifrequencial." }] },
      {
        title: "Análise",
        blocks: [
          { text: "Fígado de {{figado_dim}}, contornos regulares, com {{figado_eco}}." },
          { when: { field: "vesicula", op: "eq", value: "normal" }, text: "Vesícula biliar normodistendida, de paredes finas e conteúdo anecoico." },
          { when: { field: "vesicula", op: "eq", value: "litiase" }, text: "Vesícula biliar com imagem(ns) hiperecogênica(s) móvel(is) com sombra acústica posterior[[, a maior medindo {{calculo_maior}} cm]]." },
          { when: { field: "vesicula", op: "eq", value: "ausente" }, text: "Vesícula biliar não visualizada (status pós-colecistectomia)." },
          { when: { field: "vias_biliares", op: "eq", value: "normal" }, text: "Vias biliares intra e extra-hepáticas de calibre normal." },
          { when: { field: "vias_biliares", op: "eq", value: "dilatadas" }, text: "Dilatação das vias biliares." },
          { when: { field: "pancreas", op: "eq", value: "normal" }, text: "Pâncreas de dimensões e ecotextura normais." },
          { when: { field: "pancreas", op: "eq", value: "parcial" }, text: "Pâncreas parcialmente visualizado devido à interposição gasosa, sem alterações nas porções avaliadas." },
          { text: "Baço homogêneo[[, medindo {{baco}} cm no eixo longitudinal]]." },
          { when: { field: "aorta", op: "eq", value: "normal" }, text: "Aorta abdominal de calibre normal." },
          { when: { field: "aorta", op: "eq", value: "ectasia" }, text: "Aorta abdominal ectasiada." },
          { text: "Rins tópicos, com dimensões de {{rd}} cm (direito) e {{re}} cm (esquerdo) no eixo longitudinal, com boa diferenciação corticomedular." },
          { when: { field: "rins_achados", op: "filled" }, text: "Observa-se {{rins_achados}}." },
          { when: { field: "rins_achados", op: "empty" }, text: "Não há sinais de litíase ou dilatação pielocalicinal." },
          { when: { field: "bexiga", op: "eq", value: "normal" }, text: "Bexiga com boa repleção, paredes finas e conteúdo anecoico." },
          { when: { field: "bexiga", op: "eq", value: "vazia" }, text: "Bexiga pouco repleta, prejudicando sua avaliação." },
          { when: { field: "liquido", op: "eq", value: "ausente" }, text: "Ausência de líquido livre na cavidade abdominal." },
          { when: { field: "liquido", op: "eq", value: "presente" }, text: "Presença de líquido livre na cavidade abdominal." },
          { when: { field: "observacoes", op: "filled" }, text: "{{observacoes}}" },
        ],
      },
    ],
    conclusion: [
      { when: { field: "figado_dim", op: "eq", value: "aumentado" }, text: "Hepatomegalia." },
      { when: { field: "figado_eco", op: "eq", value: "esteatose1" }, text: "Esteatose hepática grau I." },
      { when: { field: "figado_eco", op: "eq", value: "esteatose2" }, text: "Esteatose hepática grau II." },
      { when: { field: "figado_eco", op: "eq", value: "esteatose3" }, text: "Esteatose hepática grau III." },
      { when: { field: "vesicula", op: "eq", value: "litiase" }, text: "Colelitíase." },
      { when: { field: "vesicula", op: "eq", value: "ausente" }, text: "Status pós-colecistectomia." },
      { when: { field: "vias_biliares", op: "eq", value: "dilatadas" }, text: "Dilatação das vias biliares." },
      { when: { field: "baco", op: "gt", value: 13 }, text: "Esplenomegalia." },
      { when: { field: "aorta", op: "eq", value: "ectasia" }, text: "Ectasia da aorta abdominal." },
      { when: { field: "rins_achados", op: "filled" }, text: "{{rins_achados|cap}}." },
      { when: { field: "liquido", op: "eq", value: "presente" }, text: "Líquido livre na cavidade abdominal." },
    ],
    conclusionFallback: "Exame ultrassonográfico do abdome total dentro dos limites da normalidade.",
  },
};
