const fs = require('fs');
const file = 'c:/Users/krish/Desktop/CRM/frontend/src/features/crm/quotations/pages/QuotationsPage.jsx';
let code = fs.readFileSync(file, 'utf8');

const filteredCharReplacement = `  const filteredCharacteristics = useMemo(() => {
    return configurableChars.map((ch) => {
      const targetCode = norm(ch.char_code);
      const state = actionsByTarget.get(targetCode);
      if (!state) return ch;
      
      let newCh = { ...ch };
      if (state.hidden) {
        newCh.isHidden = true;
      }
      if (state.mandatory !== null) {
        newCh.is_mandatory = state.mandatory;
      }
      if (state.allowedValues) {
        newCh.values = (ch.values || []).filter((v) => state.allowedValues.has(norm(v.value_code)));
      }
      return newCh;
    });
  }, [configurableChars, actionsByTarget]);`;

code = code.replace(/  const filteredCharacteristics = useMemo\(\(\) => \{[\s\S]*?\}, \[configurableChars, allowedValuesByTarget\]\);/, filteredCharReplacement);

const useEffectReplacement = `  useEffect(() => {
    if (!classData?.is_configurable) return;
    const nextSelections = { ...selections };
    let changed = false;

    filteredCharacteristics.forEach((ch) => {
      if (ch.isHidden) {
        if (nextSelections[ch.char_code]) {
          delete nextSelections[ch.char_code];
          changed = true;
        }
        return;
      }
      const selected = nextSelections[ch.char_code];
      if (!selected || !ch.values?.length) return;
      const stillAllowed = ch.values.some((v) => norm(v.value_code) === norm(selected));
      if (!stillAllowed) {
        delete nextSelections[ch.char_code];
        changed = true;
      }
    });

    if (changed) {
      setSelections(nextSelections);
      setResolved(null);
    }
  }, [filteredCharacteristics, classData?.is_configurable]); // eslint-disable-line react-hooks/exhaustive-deps`;

code = code.replace(/  useEffect\(\(\) => \{[\s\S]*?\}, \[filteredCharacteristics, classData\?\.is_configurable\]\); \/\/ eslint-disable-line react-hooks\/exhaustive-deps/, useEffectReplacement);


const validateReplacement = `  const validateDependencyRules = () => {
    for (const rule of dependencyRules.filter(r => r.is_active !== false)) {
      if (!isRuleTriggered(rule)) continue;

      for (const action of (rule.actions || [])) {
        const targetCode = norm(charById.get(action.target_characteristic_id)?.char_code);
        if (!targetCode) continue;
        const targetValue = selections[targetCode];

        if (action.action_type === "RESTRICT_VALUES") {
          if (!targetValue) continue;
          const allowed = (action.target_values || []).map(norm).filter(Boolean);
          if (allowed.length > 0 && !allowed.includes(norm(targetValue))) {
            return action.message || \`Invalid selection for \${targetCode}. Allowed values: \${allowed.join(", ")}\`;
          }
        } else if (action.action_type === "MAKE_MANDATORY") {
          if (!targetValue) {
            return action.message || \`\${targetCode} is required based on your selections.\`;
          }
        }
      }
    }
    return "";
  };`;

code = code.replace(/  const validateDependencyRules = \(\) => \{[\s\S]*?  \};/g, validateReplacement);

fs.writeFileSync(file, code);
