// The same regular grid and its skirts are shared by all quadtree nodes.
const float PI = 3.141592653589793;
const float R = 6371.0088;
uniform vec4 cell;       // x, y, 2^zoom, polar cap sign
uniform vec3 crop;       // local image offset and span
uniform vec3 demCrop;
uniform float gutter;
uniform float heightScale;
uniform float soften;
uniform vec4 skirtDepth;
uniform sampler2D altitude;
uniform sampler2D mapAltitude;
uniform sampler2D worldHeight;
uniform float overview;
uniform vec4 terrainEdges;
uniform vec4 coverEdges;
varying vec2 vDetail;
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
  vHeight = vAlbedo;
  float z;
  vDetail=vec2(0.);
  if(terrarium){
    vec2 size=vec2(textureSize(altitude,0));
    vHeight=((demCrop.xy+grid*demCrop.z)*(size-2.)+1.)/size;
    z=clamp(heightAndSlope(altitude,vHeight).x*.001,0.,9.);
    vDetail=vec2(feather(grid,terrainEdges),feather(grid,coverEdges));
    if(vDetail.x<1.){
      float low=texture2D(mapAltitude,vAlbedo).r;
      z=mix(low*low*9.,z,vDetail.x);
    }
  } else {
    vec4 point=textureLod(altitude,vHeight,0.);
    z=point.r*point.r*9.;
    if(crop.z>=0.){
      // Suppress isolated spikes when viewed from far away. RegionalMesh
      // uses the same filter and triangulation to project lines and picks.
      float crest=(point.a*255.-128.)/224.;
      z=clamp(z-crest*soften*smoothstep(.01,.20,z),0.,9.);
      if(overview>0.){
        float low=textureLod(worldHeight,vEarth,0.).r;
        z=mix(z,low*low*9.,overview);
      }
    }
  }
  vNormal = vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon));
  float drop=position.z>0. ? skirtDepth[int(position.z)-1] : 0.;
  vWorld = (R + z*heightScale - drop) * vNormal;
  gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.0);
}
