const { t } = require('./lang');

// OBS script (Tools > Scripts): opens the program in the background when OBS starts.
const wide = (text) => {
  const codes = Array.from({ length: text.length }, (_, i) => text.charCodeAt(i));
  return `ffi.new("uint16_t[${codes.length + 1}]", {${[...codes, 0].join(',')}})`;
};

// Paths are written as UTF-16 numbers so accents, spaces and quotes work.
function obsScript(program, args) {
  return `local ffi = require("ffi")
pcall(ffi.cdef, [[
void* ShellExecuteW(void* hwnd, const uint16_t* verb, const uint16_t* file,
                    const uint16_t* params, const uint16_t* dir, int show);
]])

local program = ${wide(program)}
local params = ${wide(args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' '))}

function script_description()
  return "${t('Abre PopChat Overlay en segundo plano al iniciar OBS.')}"
end

function script_load(settings)
  ffi.load("shell32").ShellExecuteW(nil, nil, program, params, nil, 7)
end
`;
}

module.exports = { obsScript };
