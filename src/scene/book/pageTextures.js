import * as THREE from 'three';

export const anchoPaginaDoble = 1536;
export const altoPagina = 1024;

export function createPageTextures({ prepareHandwriting, presentarSeccion, surfaceFor, isMobile, printDensity, invalidar, reportPageError, signal }) {
  function crear(w, h, dibujar) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    dibujar(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  const texturasDeIdioma = new Map();
  function crearTexto(w, h, dibujar, localizar = true) {
    const pintar = g => {
      g.clearRect(0, 0, w, h);
      g.save();
      dibujar(g);
      g.restore();
    };
    const textura = crear(w, h, pintar);
    if (localizar) texturasDeIdioma.set(textura.source, pintar);
    return textura;
  }
  const paginas = new Map();

  const placeholder = crear(anchoPaginaDoble, altoPagina, g => {
    g.fillStyle = '#fffdf8';
    g.fillRect(0, 0, anchoPaginaDoble, altoPagina);
    g.fillStyle = '#eee9df';
    for (const x of [90, 858]) {
      for (const [y, width] of [[222, 435], [380, 545], [445, 510], [510, 375]]) {
        g.beginPath();
        g.roundRect(x, y, width, 23, 10);
        g.fill();
      }
    }
  });

  function crearPagina(paso, cargar, invertir = true) {
    const izquierda = placeholder.clone();
    const derecha = izquierda.clone();
    izquierda.repeat.x = invertir ? -.5 : .5;
    izquierda.offset.x = invertir ? .5 : 0;
    derecha.repeat.x = .5;
    derecha.offset.x = .5;
    paginas.set(paso, {
      texturas: [izquierda, derecha],
      cargar: async () => {
        try {
          const [seccion] = await Promise.all([cargar(), prepareHandwriting()]);
          if (signal.aborted) return;
          const arte = await presentarSeccion(seccion);
          if (signal.aborted) return;
          const canvas = document.createElement('canvas');
          canvas.width = anchoPaginaDoble;
          canvas.height = altoPagina;
          const dibujar = g => {
            g.clearRect(0, 0, anchoPaginaDoble, altoPagina);
            g.save();
            try { arte(g); } finally { g.restore(); }
          };
          dibujar(canvas.getContext('2d'));
          const source = new THREE.Source(canvas);
          for (const textura of [izquierda, derecha]) {
            // Release the old GPU cache reference before changing its Source.
            textura.dispose();
            textura.source = source;
            textura.needsUpdate = true;
          }
          texturasDeIdioma.set(source, dibujar);
          paginas.get(paso).arte = arte;
        } catch (error) {
          paginas.get(paso).lista = undefined;
          if (!signal.aborted) reportPageError(error);
        }
        invalidar();
      },
    });
  }

  function aplicarImpresion(paso, canvas, pintar) {
    if (signal.aborted) return;
    const pagina = paginas.get(paso);
    if (pagina.impresion) {
      texturasDeIdioma.delete(pagina.impresion[0].source);
      pagina.impresion.forEach(mapa => mapa.dispose());
    }
    pagina.impresion = undefined;
    if (canvas) {
      const base = new THREE.CanvasTexture(canvas);
      base.colorSpace = THREE.SRGBColorSpace;
      base.anisotropy = 8;
      if (pintar) texturasDeIdioma.set(base.source, pintar);
      pagina.impresion = pagina.texturas.map((original, indice) => {
        const mapa = indice === 0 ? base : base.clone();
        mapa.repeat.copy(original.repeat);
        mapa.offset.copy(original.offset);
        return mapa;
      });
    } else if (canvas === undefined) {
      pagina.lista ??= pagina.cargar();
    }
    pagina.texturas.forEach((original, indice) => {
      surfaceFor(original).material.map = isMobile() && pagina.impresion ? pagina.impresion[indice] : original;
    });
    invalidar();
  }

  async function prepararOriginalMovil(paso) {
    const pagina = paginas.get(paso);
    pagina.lista ??= pagina.cargar();
    await pagina.lista;
    if (signal.aborted || !isMobile() || !pagina.arte || pagina.impresion) return;

    const densidad = printDensity();
    const canvas = document.createElement('canvas');
    canvas.width = anchoPaginaDoble * densidad;
    canvas.height = altoPagina * densidad;
    const pintar = g => {
      g.save();
      g.scale(densidad, densidad);
      pagina.arte(g, densidad);
      g.restore();
    };
    pintar(canvas.getContext('2d'));
    aplicarImpresion(paso, canvas, pintar);
  }

  return {
    pages: paginas,
    addPage: crearPagina,
    createTexture: crear,
    createTextTexture: crearTexto,
    applyPrint: aplicarImpresion,
    prepareOriginal: prepararOriginalMovil,
    release() {
      const textures = [...paginas.values()].flatMap(page => [...page.texturas, ...(page.impresion ?? [])]);
      paginas.clear();
      texturasDeIdioma.clear();
      return [placeholder, ...textures];
    },
    repaintTexture(texture) {
      const { source } = texture;
      texturasDeIdioma.get(source)(source.data.getContext('2d'));
      texture.needsUpdate = true;
    },
    repaint(book) {
      for (const [source, pintar] of texturasDeIdioma) pintar(source.data.getContext('2d'));
      book.traverse(objeto => {
        const mapa = objeto.material?.map;
        if (mapa && texturasDeIdioma.has(mapa.source)) mapa.needsUpdate = true;
      });
    },
  };
}
