// Surface of the planet from orbit: ground, sea, clouds and the lamps of the
// night side. Included by the terrain shader after the shared sky and air.
uniform sampler2D nightMap;
uniform float lamps;

// Clouds drift with the prevailing winds of each latitude while their edges
// slowly curl. Two copies half a cycle apart hide the moment each one resets.
float cloudCover(vec2 uv){
  if(fine<.5)return texture2D(weather,uv).r;
  float lat=3.14159265*(.5-uv.y);
  float wind=-.6*cos(lat*5.)+.35*cos(lat*2.);
  vec2 curl=textureLod(grain,uv*vec2(5.,2.5),2.).rg-.5;
  vec2 flow=vec2(wind*.0035,0.)+curl*.012;
  float a=fract(drift*34.), b=fract(a+.5);
  float first=texture2D(weather,uv+flow*(a-.5)).r;
  float second=texture2D(weather,uv+flow*(b-.5)).r;
  return mix(first,second,abs(1.-2.*a));
}

vec3 lampLight(vec2 uv,float veil){
  float point=texture2D(nightMap,uv).r;
  float glow=textureLod(nightMap,uv,2.6).r;
  float halo=textureLod(nightMap,uv,4.6).r;
  // Seen through cloud, a city is a soft stain.
  float sharp=pow(point,1.35)*2.1*(1.-.93*veil);
  vec3 tone=mix(vec3(1.,.50,.17),vec3(1.,.86,.64),smoothstep(.15,.8,point));
  return tone*sharp+vec3(1.,.47,.15)*(pow(glow,1.3)*.85+halo*.42)*(1.-.62*veil);
}

vec3 orbitSurface(vec3 ground,vec3 normal,vec3 eye,float sea,float overcast){
  float mu=dot(normal,sun);
  float facing=max(dot(normal,eye),.0);
  float cosine=max(.05,length(normal.xz));
  vec3 east=normalize(vec3(normal.z,0.,-normal.x));
  vec3 north=cross(normal,east);
  vec2 toUV=vec2(.15915494/cosine,-.31830989);
  vec2 sunward=vec2(dot(sun,east),dot(sun,north))*toUV;
  float slant=1./max(.16,abs(mu));
  float shade=adapted(moonShade(vWorld));

  // The cloud deck floats above the ground: shift it with the point of view
  // and cast its shadow away from the sun.
  vec2 drifted=vEarth-vec2(drift,0.);
  vec2 parallax=fine>.5 ? vec2(dot(eye,east),dot(eye,north))*toUV*.0042/max(.3,facing) : vec2(0.);
  float cover=0., relief=0., shadow=0.;
  if(overcast>0.){
    vec2 at=drifted+parallax;
    cover=cloudCover(at);
    if(fine>.5){
      vec2 step1=sunward*.0036*slant;
      relief=cover-cloudCover(at+step1);
      if(fine>1.5)relief=.6*relief+.4*(cover-cloudCover(at+step1*2.4));
      shadow=cloudCover(drifted+sunward*.0046*slant);
    } else shadow=texture2D(weather,drifted+sunward*.004*slant).r;
    cover*=overcast;
    shadow*=overcast;
  }
  float veil=smoothstep(.06,.86,cover);

  // Mountains catch the light and lengthen their shadows near the terminator.
  vec4 land=crop.z<0. ? textureLod(mapAltitude,vEarth,0.) : textureLod(worldHeight,vEarth,0.);
  vec2 slope=(land.gb*255.-128.)/(160.*vec2(cosine,1.)*19.55);
  vec3 face=normalize(normal+(-east*slope.x+north*slope.y)*5.5*(1.-sea));
  float lit=max(0.,dot(face,sun))*smoothstep(-.03,.06,mu);

  // Slightly deeper, less candied colours than the flat atlas palette.
  float grey=dot(ground,vec3(.3,.58,.12));
  ground=mix(vec3(grey),ground,mix(1.04,.94,sea))*mix(vec3(1.05,1.,.90),vec3(1.),sea);
  vec3 abyss=mix(ground,ground*vec3(.50,.70,.86),sea*(1.-smoothstep(.12,.5,ground.g)));
  vec3 direct=sunlightAt(1.,mu)*shade;
  float skyLight=smoothstep(-.16,.42,mu)*mix(.35,1.,shade);
  vec3 ambient=vec3(.20,.27,.38)*skyLight;
  vec3 colour=abyss*(direct*lit*1.32*(1.-.60*smoothstep(.1,.85,shadow))+ambient);

  if(sea>.01){
    vec2 ripple=texture2D(grain,vEarth*vec2(172.,86.)+drift*vec2(9.,-7.)).rg-.5;
    vec2 swell=texture2D(grain,vEarth*vec2(37.,19.)-drift*vec2(4.,3.)).gb-.5;
    vec3 wave=normalize(normal+(ripple.x*.05+swell.x*.05)*east+(ripple.y*.05+swell.y*.05)*north);
    float mirror=max(0.,dot(wave,normalize(eye+sun)));
    float path=pow(mirror,34.)*.19+pow(mirror,210.)*.55+pow(mirror,1500.)*.9;
    float fresnel=.35+1.4*pow(1.-facing,4.);
    colour+=direct*path*fresnel*sea*(1.-veil)*smoothstep(-.02,.1,mu)*vec3(1.,.93,.82);
  }

  // Night. Never black: moonlight keeps the coasts and ranges readable.
  float night=1.-smoothstep(-.13,.05,mu);
  vec3 full=vec3(.075,.108,.175);
  if(moon.w>.5){
    vec3 toMoon=normalize(moon.xyz);
    float phase=.5-.5*dot(toMoon,sun);
    full+=vec3(.13,.17,.26)*phase*phase*max(0.,dot(face,toMoon));
  }
  full=mix(full,vec3(.40,.45,.55),studio);
  colour+=mix(vec3(grey),ground,.55)*full*(1.-smoothstep(-.18,.16,mu))*2.1;
  float dusk=(1.-smoothstep(-.10,.02,mu))*lamps*(1.-studio);
  if(dusk>0.)colour+=lampLight(vEarth,veil)*dusk;

  if(cover>.002){
    // Cloud tops still see the sun when the ground below has lost it.
    vec3 high=sunlightAt(1.004,mu+.035)*shade;
    float wrapLight=smoothstep(-.06,.55,mu+.035);
    float form=clamp(1.+relief*2.3,.38,1.5);
    vec3 cloud=high*wrapLight*form*1.12+vec3(.21,.27,.37)*skyLight+full*.62*night;
    float dense=pow(veil,1.2)*mix(.88,.98,1.-facing);
    colour=mix(colour,cloud,dense*mix(1.,.55,night));
  }
  return colour;
}

vec3 throughAir(vec3 colour,vec3 eye){
  // Terrain is exaggerated. End the ray at the sphere instead of on top of
  // a stretched peak, which would stand above the whole atmosphere.
  vec3 ground=normalize(vWorld);
  float mu=dot(ground,eye);
  float reach=-mu+sqrt(max(0.,mu*mu+AIR_TOP*AIR_TOP-1.));
  vec3 through;
  vec3 glow=scatter(ground+eye*reach,-eye,0.,reach,fine<.5?4.:fine<1.5?7.:12.,through);
  glow*=mix(1.,adapted(moonShade(vWorld)),.8);
  // A clear view of the ground matters more here than a faithful blue veil.
  return expose(colour*mix(vec3(1.),through,.8)+glow*mix(.44,1.,pow(1.-mu,1.4)));
}
