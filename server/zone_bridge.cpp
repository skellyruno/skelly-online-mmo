#include "AwakeningRules.h"
using namespace skelly::slice;
// One authoritative party campaign. Sequences are session-wide, not chapter-local.
static World world{2};
static int chapter=0, earned_xp[2]{}, earned_relics[2]{}, sequences[2]{}, votes[2]{}, complete=0;
extern "C" {
void* memcpy(void* d,const void* s,unsigned n){auto* a=(unsigned char*)d;auto* b=(const unsigned char*)s;for(unsigned i=0;i<n;++i)a[i]=b[i];return d;}
void* memset(void* d,int v,unsigned n){auto* a=(unsigned char*)d;for(unsigned i=0;i<n;++i)a[i]=static_cast<unsigned char>(v);return d;}
void zone_reset(){world=World(2);chapter=complete=0;for(int i=0;i<2;++i)earned_xp[i]=earned_relics[i]=sequences[i]=votes[i]=0;}
int zone_action(int id,int seq,int action,int note){
    if(id<0||id>1||seq<=0||action<0||action>int(Action::rest)||(action==int(Action::note)&&(note<0||note>11)))return int(Result::invalid);
    if(seq<=sequences[id])return int(Result::replay);
    sequences[id]=seq;
    if(complete)return int(Result::locked);
    if(world.player(unsigned(id)).stage==4){
        if(action==int(Action::interact)){votes[id]=1;return int(Result::accepted);}
        return int(Result::locked);
    }
    return int(world.command(unsigned(id),unsigned(seq),static_cast<Action>(action),note));
}
void zone_step(){
    if(complete)return;
    world.step();
    if(votes[0]&&votes[1]&&world.player(0).stage==4&&world.player(1).stage==4){
        if(chapter==2){complete=1;return;}
        for(unsigned i=0;i<2;++i){earned_xp[i]+=world.player(i).xp;earned_relics[i]+=world.player(i).relic;votes[i]=0;}
        ++chapter;world=World(2,unsigned(chapter));
    }
}
int zone_state(int id,int k){if(id<0||id>1)return -1;const auto& p=world.player(unsigned(id));switch(k){case 0:return p.pos.x;case 1:return p.pos.y;case 2:return p.hp;case 3:return p.mana;case 4:return earned_xp[id]+p.xp;case 5:return earned_relics[id]+p.relic;case 6:return p.stage;case 7:return p.collected;case 8:return sequences[id];case 9:return p.downs;case 10:return p.seal;case 11:return votes[id];default:return -1;}}
int zone_info(int k){switch(k){case 0:return int(world.tick());case 1:return world.enemy().x;case 2:return world.enemy().y;case 3:return world.enemy_hp();case 4:return world.target();case 5:return world.strike().x;case 6:return world.strike().y;case 7:return chapter;case 8:return complete;default:return -1;}}
int zone_tile(int x,int y){return world.walkable({x,y});}
int zone_marker(int i,int axis){const auto p=world.marker(unsigned(i));return axis?p.y:p.x;}
}
