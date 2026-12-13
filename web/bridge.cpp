#include "CampaignRules.h"
using namespace skelly::slice;
static Campaign campaign;
extern "C" {
#ifdef __wasm__
// Bounded freestanding runtime for compiler-generated aggregate copies.
void* memcpy(void* dst,const void* src,unsigned n){auto* d=(unsigned char*)dst;auto* s=(const unsigned char*)src;for(unsigned i=0;i<n;++i)d[i]=s[i];return dst;}
void* memset(void* dst,int v,unsigned n){auto* d=(unsigned char*)dst;for(unsigned i=0;i<n;++i)d[i]=(unsigned char)v;return dst;}
#endif
void reset(){campaign=Campaign();}
int act(int a,int n){if(a<0||a>int(Action::rest)|| (a==int(Action::note)&&(n<0||n>11)))return int(Result::invalid);return int(campaign.act(static_cast<Action>(a),n));}
int state(int k){const auto& w=campaign.world();const auto& p=w.player(0);switch(k){case 0:return campaign.chapter();case 1:return p.pos.x;case 2:return p.pos.y;case 3:return p.hp;case 4:return p.mana;case 5:return campaign.xp();case 6:return campaign.relics();case 7:return p.stage;case 8:return p.collected;case 9:return w.enemy().x;case 10:return w.enemy().y;case 11:return w.enemy_hp();case 12:return w.enemy_max_hp();case 13:return w.target();case 14:return w.strike().x;case 15:return w.strike().y;case 16:return campaign.finished();case 17:return p.phrase_count;case 18:return p.downs;case 19:return p.seal;default:return -1;}}
int tile(int x,int y){return campaign.world().walkable({x,y});}
int marker(int i,int axis){auto p=campaign.world().marker(unsigned(i));return axis?p.y:p.x;}
}
