# Subnivel
Navegador para iPhone (iOS 18 o posterior) que abre Netflix con tu cuenta y pone, sobre el subtítulo en inglés, la traducción de lo que supera tu nivel.

- La contraseña la escribes en la web de Netflix. La app no la lee ni la envía.
- La traducción se hace dentro del iPhone, con el traductor de Apple, siempre de la frase entera. Debajo de una palabra solo sale lo que aparece en esa frase traducida.
- `App/dict.txt` es el diccionario de expresiones: `inglés|español|nivel (1-3)|nota`. `_` vale por cualquier palabra.
- Cada cambio compila la app en la pestaña Actions. El resultado es `Subnivel.ipa`, sin firmar.
- `App/dict.txt`, desde `#VOCABULARIO`, lo genera `tools/vocabulario.py` con datos de Apertium eng-spa (GPL-2.0, texto en `LICENCIA-vocabulario.txt`), Multilingual Central Repository / Open Multilingual WordNet (CC BY 3.0), Princeton WordNet y simplemma (MIT).
- `App/freq.txt` sale de wordfreq (Robyn Speer), datos con licencia CC BY-SA 4.0.

## Cambiar algo sin reinstalar
Edita `App/overlay.js`, `App/compat.js` o `App/dict.txt`, ejecuta `python3 tools/manifest.py` y sube el cambio. La app lo coge al abrirse (el repositorio tiene que ser público). Solo hay que reinstalar si cambian los archivos `.swift`.

## Traducción con IA (opcional)
Ajustes → «Traducción con IA (Gemini)» → «Poner la clave». Cada persona usa la suya, de Google AI Studio; se guarda en el llavero del iPhone y no está en este repositorio.
Con ella, los subtítulos del capítulo se envían a Google en bloques. Sin clave, sin internet o sin cupo se usa el traductor del iPhone.

## Español oficial de Netflix
Al empezar un capítulo la app activa un momento la pista de subtítulos en español para que la web baje su archivo y vuelve a dejar la inglesa. Cada frase inglesa se empareja por tiempo con la española. Si el título no tiene español, se usa el traductor.
