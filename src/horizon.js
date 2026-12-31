import * as T from 'three'
import { movingPaint } from './impasto.js'
import { TAU, vec, seeded, SEA, rgb } from './core.js'

// Sample the sky in angular space, with a different strip at the antipode to leave only one crescent.
export function makeSky(scene, tex, clock, festival, blocky) {
  const sky = new T.Mesh(
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      depthTest: true,
      uniforms: {
        paint: { value: tex.sky },
        currents: { value: tex.current },
        relief: { value: tex.relief.texture },
        flowTime: clock,
        clock,
        festival,
        blocky
      },
      vertexShader: `
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
    }`,
      fragmentShader: `
    uniform sampler2D paint;
    uniform float clock,festival;
    uniform bool blocky;
    varying vec3 ray;
    const float PI=3.141592653589793;
    ${movingPaint}
    vec3 skyPaint(float a,float v){
      float l=abs(a);
      float x=.5+a/2.16;
      vec3 front=l<1.08?sampleSky(vec2(clamp(x,.001,.999),v)):vec3(0.);
      if(l<=.925)return front;
      float s=a<0.?a+2.*PI:a;
      // Give the back of the dome a continuous derivative at the antimeridian.
      float u1=.593-(s-1.)*.334;
      float u2=.342+(s-PI)*.373;
      float u3=.612-(s-3.87)*.411;
      float vy=.5+(v-.5)*(.88+.054*cos(s*4.))+.061*sin(s*4.);
      float edge=s+.049*sin(11.*v+5.*s);
      vec3 east=edge<2.50?sampleSky(vec2(clamp(u1,.002,.632),clamp(vy+.044,.002,.998))):vec3(0.);
      vec3 south=edge>2.22&&edge<4.03?sampleSky(vec2(clamp(u2,.002,.632),clamp(vy,.002,.998))):vec3(0.);
      vec3 west=edge>3.76?sampleSky(vec2(clamp(u3,.002,.632),clamp(vy-.045,.002,.998))):vec3(0.);
      vec3 other=mix(east,south,smoothstep(2.23,2.49,edge));
      other=mix(other,west,smoothstep(3.77,4.02,edge));
      other=mix(other,other*vec3(.86,.99,1.13),.65-.35*cos(s*3.));
      return mix(front,other,smoothstep(.925,1.077,l));
    }
    void main(){
      vec3 r=normalize(ray);
      float a=atan(r.x,-r.z);
      float elev=asin(r.y);
      if(blocky){
        a=(floor(a*158.)+.5)/158.;
        elev=(floor(elev*158.)+.5)/158.;
        r.xz=(floor(r.xz*158.)+.5)/158.;
      }
      float vv=(elev+.04)/.99;
      float v=clamp(vv,.001,.999);
      vec3 col=elev<.944?skyPaint(a,v):vec3(0.);
      // A painted whirlpool over the zenith avoids a pinched projection at the pole.
      vec3 pole=elev>.714?sampleSky(vec2(.36,.412)+r.xz*vec2(.32,.768)):vec3(0.);
      col=mix(col,pole,smoothstep(.715,.943,elev));
      col=pow(col,vec3(1.16,1.18,1.26))*vec3(.91,.98,.96);
      col*=1.-.118*smoothstep(.34,.88,elev);
      float amber=smoothstep(.5,1.,col.r-col.b+.3)*smoothstep(.42,.9,col.r);
      col+=amber*vec3(.23,.108,.055)*(.9+.1*cos(clock*1.2+7.*a));
      col+=vec3(.1,.12,.05)*festival;
      col=mix(vec3(.36,.66,.8),col,smoothstep(-.07,.124,elev));
      if(blocky){
        col=floor(col*20.+.5)/20.;
        col=pow(col,vec3(1.05,1.,1.02));
      }
      gl_FragColor=vec4(col,1.);
    }`
    })
  )
  sky.frustumCulled = false
  sky.renderOrder = 7
  scene.add(sky)
  const rand = seeded(47),
    peaks = [],
    profiles = []
  // Three fully modelled mountain rims, each with its own silhouette, ridgelines and pigment.
  for (let k = 0; k < 3; k++) {
    const pos = [],
      uv = [],
      idx = [],
      colors = [],
      segments = 380,
      rows = 9
    const phases = Array.from({ length: 6 }, () => rand(0, TAU))
    const h = a =>
      7 +
      10 * k +
      Math.sin(5 * a + phases[0]) * 4.3 +
      Math.sin(9 * a + phases[1]) * 2.2 +
      Math.sin(17 * a + phases[2]) * 3 +
      Math.cos(26 * a + phases[3]) * 2.1 +
      Math.cos(41 * a + phases[4]) * 1.3 +
      Math.sin(65 * a + phases[5]) * 0.96 +
      6 * Math.sin(a * 3) ** 2
    profiles.push(h)
    for (let i = 0; i <= segments; i++) {
      const a = (TAU * i) / segments
      for (let j = 0; j <= rows; j++) {
        const t = j / rows
        const r = 115 + 39 * k + Math.sin(8 * a + 1.2 * k) * 6 + t * 24 + Math.sin(a * 29 + t * 3) * 3
        const angle = a + 0.044 * (1 - t) * Math.sin(a * 8 + 4 * t)
        const y = -5 + (h(a) + 5) * t + Math.sin(a * 31 + t * 3) * 2 * (1 - t)
        pos.push(r * Math.sin(angle), y, -r * Math.cos(angle))
        uv.push(i * 0.067 + (1 - t) * Math.sin(a * 13) * 0.23, t * 1.25)
        const intensity = rand(0.89, 1.1) * (0.76 + 0.24 * t)
        colors.push(...rgb([0x112f51, 0x1f4979, 0x3e699d][k]).map(c => c * intensity))
        if (i && j) {
          const p = i * (rows + 1) + j,
            q = p - (rows + 1)
          idx.push(q - 1, q, p - 1, p - 1, q, p)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('shade', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const mountain = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: { stone: { value: tex.slate } },
        side: T.DoubleSide,
        vertexShader: `
      attribute vec3 shade;
      varying vec3 c, n;
      varying vec2 st;
      void main(){
        c=shade;n=normal;st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
        fragmentShader: `
      uniform sampler2D stone;
      varying vec3 c,n;
      varying vec2 st;
      void main(){
        vec3 col=texture2D(stone,st).rgb;
        float light=.89+.2*n.y-.24*n.x;
        gl_FragColor=vec4(c*(.27+col*1.44)*light,1.);
      }`
      })
    )
    scene.add(mountain)
    peaks.push(mountain)
  }
  let hills
  return {
    relief: tex.relief,
    switch(on) {
      if (on && !hills) {
        hills = mountainBlocks(profiles)
        scene.add(hills)
      }
      for (const p of peaks) p.visible = !on
      if (hills) hills.visible = on
    }
  }
}

// Sample the same ridges on a horizontal grid, producing mountain steps and cliffs.
function mountainBlocks(profiles) {
  const cells = [],
    rand = seeded(412)
  const step = 3.8
  for (let i = -63; i <= 63; i++)
    for (let j = -63; j <= 63; j++) {
      const x = i * step,
        z = j * step,
        r = Math.hypot(x, z),
        angle = Math.atan2(x, -z)
      if (r < 104 || r > 235) continue
      for (const [k, h] of profiles.entries()) {
        const inner = 114 + 39 * k + Math.sin(8 * angle + 1.2 * k) * 6 + Math.sin(angle * 29) * 3
        const scale = (r - inner) / 24
        if (scale < 0 || scale > 1.27) continue
        const y = 3.15 * Math.round((h(angle) * Math.min(1, scale) + rand(-1.6, 1.6)) / 3.15)
        if (y < 0) continue
        const ink = rgb([0x112f51, 0x224a7f, 0x4773a7][k]).map(
          v => v * rand(0.89, 1.06) * (0.68 + 0.35 * scale)
        )
        cells.push({ x, z, y, ink })
      }
    }
  const mat = new T.ShaderMaterial({
    vertexShader: `
      varying vec3 col;
      varying vec3 p;
      void main(){
        p=(instanceMatrix*vec4(position,1.)).xyz;
        col=instanceColor*(.98+.35*normal.y-.19*normal.x+.04*normal.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 col;
      varying vec3 p;
      void main(){
        float s=fract(dot(floor(p/2.),vec3(.128,.27,.675)));
        gl_FragColor=vec4(col*(.93+.14*s),1.);
      }`
  })
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), mat, cells.length)
  const m = new T.Matrix4()
  cells.forEach(({ x, y, z, ink }, i) => {
    mesh.setMatrixAt(i, m.makeScale(step, y + 6, step).setPosition(x, y / 2 - 3, z))
    mesh.setColorAt(i, new T.Color(...ink))
  })
  mesh.name = 'Mountain steps'
  return mesh
}

export function makeLake(scene, tex, clock, festival, blocky) {
  const target = new T.WebGLRenderTarget(690, 384, { depthBuffer: true, generateMipmaps: false })
  const mirror = new T.PerspectiveCamera()
  const water = new T.Mesh(
    new T.PlaneGeometry(620, 620),
    new T.ShaderMaterial({
      uniforms: { clock, festival, blocky, reflected: { value: target.texture }, stroke: { value: tex.slate } },
      vertexShader: `
    varying vec3 p;
    varying vec4 clip;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      clip=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_Position=clip;
    }`,
      fragmentShader: `
    uniform sampler2D reflected,stroke;
    uniform float clock,festival;
    uniform bool blocky;
    varying vec3 p;
    varying vec4 clip;
    void main(){
      vec3 v=cameraPosition-p;
      float dist=length(v);
      float edge=1.-abs(normalize(v).y);
      vec2 st=clip.xy/clip.w*vec2(.5,-.5)+.5;
      vec2 w=p.xz;
      float t=clock*.35;
      if(blocky) {
        w=(floor(w*4.)+.5)*.25;
        t=floor(t*18.)/18.;
        st=(floor(st*vec2(288.,180.))+.5)/vec2(288.,180.);
      }
      vec2 f=w*vec2(.068,.28);
      vec3 a=texture2D(stroke,f+vec2(.09*t,.12*t+sin(w.x*2.+w.y*.5+t)*.05)).rgb;
      vec3 b=texture2D(stroke,f.yx*.44+vec2(-.11*t,.13*t)).rgb;
      float ripple=sin(dot(w,vec2(.9,2.2))+t*3.)+.45*sin(dot(w,vec2(-.9,3.7))+.8*t);
      vec2 warp=vec2((a.x-.36)*.08+cos(w.y+t)*.002,(b.g-.43)*.15+.008*ripple);
      if(blocky) warp=floor(warp*87.+.5)/87.;
      vec3 ref=texture2D(reflected,clamp(st+warp,.002,.998)).rgb;
      vec3 body=mix(vec3(.008,.126,.231),vec3(.012,.405,.553),clamp(.15+ripple*.16+a.r*.97,0.,1.));
      vec3 col=mix(body,ref*(.87+.3*ripple)+vec3(.00,.045,.085),.35+.42*edge);
      col+=smoothstep(.59,.74,(a.r+b.g)*.5+.046*ripple)*vec3(.49,.87,.94)*.52;
      col+=smoothstep(.51,.89,ref.r)*vec3(.65,.27,.02);
      col+=festival*vec3(.04,.09,.12);
      if(blocky) col=floor(col*21.+.5)/21.;
      gl_FragColor=vec4(mix(col,vec3(.11,.24,.39),smoothstep(79.,198.,dist)),1.);
    }`
    })
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = SEA
  scene.add(water)
  let prev = 0,
    lastPos = vec(0, -99, 0),
    lastRot = new T.Quaternion()
  return {
    target,
    water,
    draw(renderer, scene, camera, time, force = false) {
      const moved =
        lastPos.distanceToSquared(camera.position) > 0.0001 || lastRot.angleTo(camera.quaternion) > 0.001
      if (!force && !moved && time - prev < 0.09) return
      prev = time
      lastPos.copy(camera.position)
      lastRot.copy(camera.quaternion)
      mirror.position.copy(camera.position)
      mirror.position.y = 2 * SEA - camera.position.y
      mirror.rotation.set(-camera.rotation.x, camera.rotation.y, -camera.rotation.z, 'YXZ')
      mirror.projectionMatrix.copy(camera.projectionMatrix)
      mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
      water.visible = false
      renderer.setRenderTarget(target)
      renderer.render(scene, mirror)
      renderer.setRenderTarget(null)
      water.visible = true
    }
  }
}
