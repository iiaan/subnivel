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

## Cómo se decide la palabra que sale debajo
1. Se parte de la frase española entera (la oficial de Netflix si la hay).
2. Cada palabra inglesa difícil propone traducciones: primero las que más usan los traductores de verdad (`tools/parejas.txt`, aprendido con eflomal de 145.000 pares de Tatoeba), luego las de diccionario.
3. Solo valen las que están en esa frase, en cualquier conjugación. Se emparejan de una en una, de la más segura a la menos (*competitive linking*).
4. Lo que no se confirma se queda sin traducir (tocándolo sale la frase), salvo expresiones hechas a mano. La frase entera solo sale en «Desde cero».

`tools/medir/` mide el resultado con 3.634 frases que no se usaron para aprender.
