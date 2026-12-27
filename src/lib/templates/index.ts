import type { TemplateDefinition } from "../engine/types";
import { usAbdomeTotal } from "./us-abdome-total";
import { usMama } from "./us-mama";
import { usObstetrico } from "./us-obstetrico";
import { usTireoide } from "./us-tireoide";

/** Templates "de fábrica" — gravados na tabela exam_templates pelo seed. */
export const BUILTIN_TEMPLATES: TemplateDefinition[] = [usTireoide, usAbdomeTotal, usMama, usObstetrico];
