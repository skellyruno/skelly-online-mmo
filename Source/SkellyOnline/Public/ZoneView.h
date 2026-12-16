#pragma once
#include "AwakeningRules.h"
namespace skelly::online {
using slice::Point;
struct ActorView { Point pos{}; int hp=0,mana=0,xp=0,relics=0,stage=0,shards=0,sequence=0,downs=0; bool seal=false,ready=false; };
struct Snapshot {
    int self=-1,tick=-1,chapter=-1,result=-1; bool complete=false;
    std::array<ActorView,2> actors{};
    Point enemy{},strike{}; int enemyHp=0,target=-1;
    std::array<std::array<bool,13>,9> tiles{};
    std::array<Point,3> markers{};
    bool walkable(Point p)const{return p.x>=0&&p.x<13&&p.y>=0&&p.y<9&&tiles[p.y][p.x];}
    bool valid()const {
        if(self<0||self>1||tick<0||tick>10000||chapter<0||chapter>2||result<-1||result>7||enemyHp<0||enemyHp>100+20*chapter||target<-1||target>1)return false;
        if(!walkable(enemy)||(target>=0&&!walkable(strike))||(enemyHp==0&&target>=0))return false;
        for(auto m:markers)if(!walkable(m))return false;
        if(!walkable({1,1}))return false;
        for(const auto& a:actors){if(!walkable(a.pos)||a.hp<0||a.hp>100||a.mana<0||a.mana>100||a.xp<0||a.xp>450||a.relics<0||a.relics>3||a.stage<0||a.stage>4||a.shards<0||a.shards>7||a.sequence<0||a.downs<0)return false;}
        if(complete&&(chapter!=2||actors[0].stage!=4||actors[1].stage!=4))return false;
        return true;
    }
};
// Non-authoritative presentation state. Never reads or writes a local campaign save.
// After an ambiguous POST failure, fetch server state before sending another command.
class Session {
    Snapshot state_{}; bool ready_=false,busy_=false,sync_=false;
public:
    bool ready()const{return ready_;} bool busy()const{return busy_;} bool needsSync()const{return sync_||!ready_;}
    const Snapshot& state()const{return state_;}
    bool beginPoll(){if(busy_)return false;busy_=true;return true;}
    int beginAction(){if(busy_||needsSync()||state_.complete||state_.actors[state_.self].sequence==2147483647)return 0;busy_=true;return state_.actors[state_.self].sequence+1;}
    void failed(){busy_=false;sync_=true;}
    bool receive(const Snapshot& next){
        busy_=false;
        if(!next.valid()||(ready_&&(next.self!=state_.self||next.tick<state_.tick||next.chapter<state_.chapter||next.actors[next.self].sequence<state_.actors[state_.self].sequence))){sync_=true;return false;}
        state_=next;ready_=true;sync_=false;return true;
    }
};
}
