// The same regular grid and its skirts are shared by all quadtree nodes.
const float PI = 3.141592653589793;
const float R = 6371.0088;
uniform vec4 cell;       // x, y, 2^zoom, polar cap sign
uniform vec3 crop;       // local image offset and span
uniform vec3 demCrop;
uniform float gutter;
uniform float heightScale;
uniform float skirtDepth;
uniform sampler2D altitude;
uniform sampler2D mapAltitude;
uniform vec4 terrainEdges;
uniform vec4 coverEdges;
varying vec2 vDetail;
uniform bool terrarium;
varying vec2 vEarth;
varying vec2 vAlbedo;
varying vec2 vHeight;
varying vec2 vGrid;
varying vec3 vNormal;
varying vec3 vWorld;

float feather(vec2 p,vec4 edges){
  vec4 v=smoothstep(vec4(.0),vec4(.22),vec4(p.x,1.-p.x,p.y,1.-p.y));
  return max(0.,1.-dot(1.-v,edges));
}

void main() {
  vec2 grid = position.xy;
  vec2 merc = (cell.xy + grid)/cell.z;
  float lat = 2.0*atan(exp(PI*(1.0-2.0*merc.y)))-PI*0.5;
  if(cell.w!=0.0) lat = cell.w*mix(1.48442222975,PI*0.5,grid.y);
  float lon = (merc.x*2.0-1.0)*PI;
  vEarth = vec2(merc.x,0.5-lat/PI);
  vAlbedo = crop.z < 0.0 ? vEarth : (crop.xy + grid*crop.z)*(1.0-2.0*gutter)+gutter;
  vGrid=grid;
  vHeight = terrarium ? demCrop.xy+grid*demCrop.z : vAlbedo;
  vec3 pixel = texture2D(altitude,vHeight).rgb;
  float z = terrarium ? clamp((dot(pixel.rg,vec2(65280.,255.))-32768.)*0.001,0.,9.) : pixel.r*pixel.r*9.;
  vDetail=vec2(0.);
  if(terrarium){
    vDetail=vec2(feather(grid,terrainEdges),feather(grid,coverEdges));
    if(vDetail.x<1.){
      float low=texture2D(mapAltitude,vAlbedo).r;
      z=mix(low*low*9.,z,vDetail.x);
    }
  }
  vNormal = vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon));
  vWorld = (R + z*heightScale - position.z*skirtDepth) * vNormal;
  gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.0);
}
