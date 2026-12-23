// Regional relief. Heights use the same square-root companding as the
// vertex shader. Distance and height are both in kilometres.
uniform sampler2D mapAltitude;
uniform sampler2D worldHeight;
uniform sampler2D worldColor;
uniform float overview;
varying vec2 vEarth;
uniform vec3 crop;
uniform float heightScale;
uniform float distanceToTarget;
uniform float regional;

float elevation(vec2 uv) {
  float z=textureLod(mapAltitude,uv,0.).r;
  return z*z*9.;
}

// Follow the sun over the DEM. Use the actual ground distance of a
// texel and taper the weight as each tap approaches the tile boundary.
float ridgeShadow(vec2 uv, vec2 texel, vec2 km, vec2 light, float sunlit, float z) {
  if(sunlit<-.14 || sunlit>.94 || interactive)return 0.;
  float horizontal=max(length(light),.001);
  vec2 stepUV=texel*light/horizontal*km.y/km;
  float slope=max(sunlit,0.)/(horizontal*min(heightScale*.72,12.));
  float rise=0.;
  float d=1.55;
  for(int i=0;i<5;i++){
    vec2 sampleUV=uv+stepUV*d;
    vec2 inset=min(sampleUV,1.-sampleUV)/texel;
    float amount=smoothstep(.15,2.4,min(inset.x,inset.y));
    float angle=(elevation(sampleUV)-z-.034)/(km.y*d);
    rise=max(rise,amount*(angle-slope));
    d*=1.91;
  }
  return smoothstep(.002,.12,rise)*(1.-smoothstep(.72,.94,sunlit));
}

vec3 regionalLand(vec3 value,vec3 normal,vec2 uv,vec3 grainValue,float sunlit){
  // Ease the vivid orbital palette towards olive woodland and dry ochre.
  float green=smoothstep(-.044,.149,value.g-value.r);
  float grey=dot(value,vec3(.30,.58,.12));
  vec3 colour=mix(vec3(grey),value,mix(.89,.79,green));
  colour*=mix(vec3(.96,.945,.932),vec3(.943,.790,.768),green);
  colour+=vec3(.005,.011,.021);
  colour*=1.+dot(grainValue,vec3(.188,.14,.123));
  colour+=green*grainValue.r*vec3(.025,.008,-.019);
  // Fine DEMs already have their own light, sky occlusion and cast shadows.
  if(terrarium || heightScale==0.)return colour;
  vec2 size=vec2(textureSize(mapAltitude,0));
  vec2 texel=1./size;
  float cosine=max(.02,length(normal.xz));
  // The global equirectangular fallback has constant north-south spacing.
  // On z5 Mercator patches both axes contract towards the poles.
  bool globe=crop.z<0.;
  vec2 km=globe ? vec2(cosine,1.)*(40030.23/size.x) : vec2(1250.94*cosine/(size.x-4.));
  // The regional height texture also stores derivatives. Blend in a
  // coarser scale to keep thin ridges stable as the camera recedes.
  vec4 point=textureLod(mapAltitude,uv,globe ? 0. : .68*smoothstep(2300.,6500.,distanceToTarget));
  float z=point.r*point.r*9.;
  vec2 slope=(point.gb*255.-128.)/(160.*km);
  float crest=(point.a*255.-128.)/(224.*km.y);
  float localZ=z;
  if(!globe && overview>0.){
    vec4 low=textureLod(worldHeight,vEarth,0.);
    vec2 spacing=vec2(cosine,1.)*(40030.23/float(textureSize(worldHeight,0).x));
    z=mix(z,low.r*low.r*9.,overview);
    slope=mix(slope,(low.gb*255.-128.)/(160.*spacing),overview);
    crest=mix(crest,(low.a*255.-128.)/(224.*spacing.y),overview);
  }
  // A latitude-only snow line would bury the high, dry interior of
  // plateaux. Keep shallow slopes below the local firn line mineral.
  float steepness=length(slope);
  float latitude=abs(normal.y);
  float snowline=5.64-2.86*smoothstep(.568,.73,latitude)-1.51*smoothstep(.73,.92,latitude);
  snowline-=.42*smoothstep(.07,.28,steepness);
  snowline-=.68*(globe ? 1. : overview)*smoothstep(.012,.04,steepness)*smoothstep(3.,4.7,z);
  float bare=(1.-smoothstep(snowline-.53,snowline+.28,z+grainValue.r*.21))
             *smoothstep(3.43,4.2,z)*smoothstep(.28,.65,value.b);
  vec3 soil=mix(vec3(.636,.536,.43),vec3(.447,.452,.352),smoothstep(.42,.62,latitude));
  soil*=.51+.65*grey+grainValue.g*.21;
  colour=mix(colour,soil,.94*bare);
  // In the subarctic the baked snow tint can extend down to the
  // foothills. Let the underlying rock show through away from the crests.
  float subarctic=smoothstep(.81,.875,normal.y)*(1.-smoothstep(.91,.97,normal.y));
  float thaw=subarctic*smoothstep(.27,.73,z)*(1.-smoothstep(snowline-.57,snowline+.24,z));
  colour=mix(colour,vec3(.364,.4,.32)*(.64+.6*grey),.74*thaw*smoothstep(.36,.79,value.b));
  vec3 east=normalize(vec3(normal.z,0.,-normal.x));
  vec3 north=cross(normal,east);
  vec2 light=vec2(dot(sun,east),-dot(sun,north));
  float shadow=globe ? 0. : (1.-overview)*ridgeShadow(uv,texel,km,light,sunlit,localZ);
  float foothills=1.-smoothstep(.008,.09,steepness);
  float strength=min(14.,.75+heightScale*.48)*(1.+.64*foothills);
  vec3 face=normalize(normal+(-east*slope.x+north*slope.y)*strength);
  float direct=dot(face,sun)-sunlit;
  float sky=dot(face,normalize(normal+.72*north-.55*east))-.74;
  float daylight=smoothstep(-.17,.23,sunlit);
  float exposure=clamp(1.+.23*sky+daylight*(.40*direct-.26*shadow)+clamp(crest*3.1,-.19,.18),.48,1.4);
  vec3 bounce=vec3(.022,.048,.095)*max(0.,1.-exposure);
  return colour*exposure+bounce;
}

// Compress shelf / abyss contrast without losing the underlying seafloor.
vec3 regionalSea(vec3 value){
  float depth=dot(value,vec3(.04,.44,.52));
  vec3 colour=vec3(.135,.192,.274)+vec3(.142,.239,.341)*depth;
  colour+=vec3(.026,.049,.043)*smoothstep(.37,.69,depth);
  return colour;
}
