// A living portrait. One small shader bends the figure smoothly, so the head
// turns, the hair sways and the shoulders rise without any visible seams.
import { quality } from './quality.js';

const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}';
const FRAGMENT = `precision mediump float;
varying vec2 v;
uniform sampler2D bg,figure,lids;
uniform vec2 crop,neck,zoom;
uniform vec4 glow;   // x, y, size, strength
uniform vec3 tint;
uniform vec4 pose;   // turn, breath, hair phase, blink
void main(){
  // Fill the space from the top: crop is the visible share of the picture.
  vec2 p=vec2(.5+(v.x-.5)*crop.x,v.y*crop.y);
  // Measured as if the picture were head and shoulders, whatever it shows.
  float n=neck.y*zoom.x+zoom.y,y=p.y*zoom.x+zoom.y;
  float head=1.-smoothstep(n-.06,n+.2,y);
  float a=pose.x*.045*head;
  vec2 q=p-neck;
  vec2 s=neck+vec2(cos(a)*q.x+sin(a)*q.y,cos(a)*q.y-sin(a)*q.x);
  s.x-=pose.x*.008*head/zoom.x;
  float hair=smoothstep(.1,.34,abs(q.x)*zoom.x)*smoothstep(.12,.7,y)*(1.-smoothstep(.86,1.05,y));
  s.x+=sin(pose.z+y*6.)*.0055*hair/zoom.x;
  s.y+=pose.y*.0045*(1.-smoothstep(.75,1.,y)*.6)/zoom.x;
  vec4 f=texture2D(figure,s),l=texture2D(lids,s)*pose.w;
  f=l+f*(1.-l.a);
  vec2 b=(p-.5)*.965+.5+vec2(pose.x*.006,0.);
  vec3 c=f.rgb+texture2D(bg,b).rgb*(1.-f.a);
  vec2 d=(p-glow.xy)/max(glow.z,.001);
  c+=tint*exp(-dot(d,d)*2.5)*glow.w;
  gl_FragColor=vec4(c,1.);
}`;

const picture = async (name) => {
  const img = new Image();
  img.src = `art/${name}.webp`;
  await img.decode();
  return img;
};

class Portrait {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'portrait';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.sets = new Map();
    this.gl = this.canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!this.gl) return;
    this.setUp();
    // Phones may drop the drawing context in the background.
    this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.sets.clear();
      this.setUp();
      if (this.look) this.show(this.look);
    });
    quality.onChange(() => this.resize());
    new ResizeObserver(() => this.resize()).observe(this.canvas);
  }

  setUp() {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
    this.at = Object.fromEntries(['bg', 'figure', 'lids', 'crop', 'neck', 'zoom', 'glow', 'tint', 'pose'].map((n) => [n, gl.getUniformLocation(program, n)]));
    ['bg', 'figure', 'lids'].forEach((n, i) => gl.uniform1i(this.at[n], i));
  }

  async show(look) {
    this.look = look;
    if (!this.gl) {
      this.canvas.style.background = `url("art/foe-${look.art}.webp") 50% 0 / cover, url("art/foe-${look.art}-bg.webp") 50% 0 / cover`;
      return;
    }
    let set = this.sets.get(look.art);
    if (!set) {
      const images = await Promise.all(['-bg', '', '-lids'].map((part) => picture(`foe-${look.art}${part}`))).catch(() => null);
      if (!images) return;
      set = this.sets.get(look.art) ?? images.map((img) => this.texture(img));
      this.sets.set(look.art, set);
    }
    // Someone else may have been chosen while these were loading.
    if (this.look !== look) return;
    const { gl } = this;
    set.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    gl.uniform2fv(this.at.neck, look.neck);
    gl.uniform2fv(this.at.zoom, look.zoom ?? [1, 0]);
    const hex = look.glow?.[3] ?? '#000000';
    gl.uniform3fv(this.at.tint, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
    this.current = look;
    this.nextBlink = 1.6;
    this.start = null;
    this.dirty = true;
    this.run();
  }

  texture(img) {
    const { gl } = this;
    const t = gl.createTexture();
    // A spare unit: pictures that finish loading late must not replace the ones
    // on screen, which are in units 0 to 2.
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    const scale = quality.lite ? 1 : Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(w * scale);
    this.canvas.height = Math.round(h * scale);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.crop = w > h ? [1, h / w] : [w / h, 1];
    this.dirty = true;
    this.run();
  }

  run() {
    if (this.running) return;
    this.running = true;
    const frame = (ms) => {
      if (!this.canvas.isConnected) {
        this.running = false;
        return;
      }
      requestAnimationFrame(frame);
      if (!this.current || !this.crop || (quality.still && !this.dirty)) return;
      // The movement is slow, so 30 pictures a second look the same as 60.
      if (!this.dirty && ms - this.drawn < 30) return;
      this.drawn = ms;
      this.dirty = false;
      this.start ??= ms;
      this.draw(quality.still ? 0 : (ms - this.start) / 1000);
    };
    requestAnimationFrame(frame);
  }

  draw(time) {
    const { gl, at, current: look } = this;
    const t = time * look.speed;
    // Slow, uneven turns: two waves that rarely line up.
    const turn = (Math.sin(t * 0.55) * 0.65 + Math.sin(t * 0.31 + 0.4) * 0.45 - Math.sin(0.4) * 0.45) * look.sway;
    let blink = 0;
    const since = time - this.nextBlink;
    if (since > 0) {
      blink = since < 0.06 ? since / 0.06 : since < 0.13 ? 1 : Math.max(0, 1 - (since - 0.13) / 0.09);
      if (since > 0.22) {
        this.blinks = (this.blinks ?? 0) + 1; // every fifth is a double blink
        this.nextBlink = time + (this.blinks % 5 === 0 ? 0.12 : 2.4 + Math.random() * 3.4);
      }
    }
    gl.uniform2fv(at.crop, this.crop);
    gl.uniform4f(at.pose, turn, Math.sin(time * 1.5), time * 1.25, blink);
    const [x, y, size, , strength] = look.glow ?? [0, 0, 0, 0, 0];
    gl.uniform4f(at.glow, x, y, size, strength * (0.72 + 0.2 * Math.sin(time * 2.1) + 0.08 * Math.sin(time * 7.3)));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

let portrait;
/** The one portrait canvas, showing the given appearance. */
export function showPortrait(look) {
  portrait ??= new Portrait();
  portrait.show(look);
  return portrait.canvas;
}
