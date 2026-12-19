// Controllo minimo di JSON Schema (il sottoinsieme usato da docs/errori.schema.json), senza dipendenze.
export function controlla(schema, v, dove = '$', out = []){
 const t = Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v;
 if (schema.enum && !schema.enum.includes(v)) out.push(`${dove}: «${v}» non è tra ${schema.enum.join(', ')}`);
 if (schema.type && !(schema.type === t || (schema.type === 'number' && t === 'integer'))) { out.push(`${dove}: tipo ${t}, atteso ${schema.type}`); return out; }
 if (t === 'string'){
  if (schema.minLength != null && v.length < schema.minLength) out.push(`${dove}: troppo corto`);
  if (schema.maxLength != null && v.length > schema.maxLength) out.push(`${dove}: troppo lungo (${v.length})`);
  if (schema.pattern && !new RegExp(schema.pattern).test(v)) out.push(`${dove}: «${v}» non rispetta ${schema.pattern}`);
 }
 if (t === 'integer'){ if (schema.minimum != null && v < schema.minimum) out.push(`${dove}: < ${schema.minimum}`); if (schema.maximum != null && v > schema.maximum) out.push(`${dove}: > ${schema.maximum}`); }
 if (t === 'object'){
  for (const k of schema.required || []) if (!(k in v)) out.push(`${dove}: manca «${k}»`);
  for (const [k, x] of Object.entries(v)){
   if (schema.properties && schema.properties[k]) controlla(schema.properties[k], x, `${dove}.${k}`, out);
   else if (schema.additionalProperties === false) out.push(`${dove}: campo in più «${k}»`);
  }
 }
 if (t === 'array' && schema.items) v.forEach((x, i) => controlla(schema.items, x, `${dove}[${i}]`, out));
 return out;
}
