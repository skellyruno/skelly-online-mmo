#pragma once
#include "ActionDungeon.h"
#include <limits>
namespace skelly::action::online {
// Network state is presentation-only. It never overwrites the local Dungeon.
struct Snapshot {
    int self=0, accepted=0, applied=0;
    std::array<int,37> values{};
    bool valid() const {
        const auto& v=values;
        auto bounded=[](int x,int a,int b){return x>=a&&x<=b;};
        auto point=[&](int x,int y){return bounded(x,0,4999)&&bounded(y,0,3799);};
        if(!bounded(self,0,1)||accepted<0||applied<0||applied>accepted||!bounded(v[0],0,72000)||!bounded(v[1],0,1)||!bounded(v[2],0,1)|| (v[1]&&v[2])||!bounded(v[3],0,v[0])||(v[4]!=170&&v[4]!=240&&v[4]!=330)||v[5]!=2)return false;
        for(int k:{6,16})if(!point(v[k],v[k+1])||!bounded(v[k+2],0,100)||!bounded(v[k+3],0,100)||!bounded(v[k+4],0,7)||!bounded(v[k+5],0,10)||!bounded(v[k+6],0,9)||!bounded(v[k+7],0,20)||!bounded(v[k+8],0,1)||!bounded(v[k+9],0,1)|| (v[k+9]&&(!v[1]||!v[k+8])))return false;
        return point(v[26],v[27])&&point(v[28],v[29])&&bounded(v[31],1,100000)&&bounded(v[30],0,v[31])&&bool(v[1])==(v[30]==0)&&bool(v[2])==(v[8]==0&&v[18]==0)&&bounded(v[32],1,3)&&bounded(v[33],1,3)&&bounded(v[34],0,16)&&bounded(v[35],0,18)&&bounded(v[36],-1,1);
    }
    Hero hero(unsigned i) const {const int* a=values.data()+6+10*i;return {{a[0],a[1]},a[2],a[3],unsigned(a[4]),unsigned(a[5]),unsigned(a[6]),unsigned(a[7]),a[8]!=0};}
    Boss boss()const {const int* a=values.data()+26;return {{a[0],a[1]},{a[2],a[3]},a[4],a[5],a[6],a[7],unsigned(a[8]),unsigned(a[9]),a[10]};}
    int tick()const{return values[0];} bool victory()const{return values[1]!=0;} bool defeated()const{return values[2]!=0;}
};
class Session {
    Snapshot state_{};bool ready_=false,busy_=false,sync_=true;int issued_=0;
public:
    bool ready()const{return ready_;} bool busy()const{return busy_;} bool needsSync()const{return sync_;} const Snapshot& state()const{return state_;}
    bool beginPoll(){if(busy_)return false;busy_=true;return true;}
    int beginInput(){if(busy_||sync_||!ready_||state_.victory()||state_.defeated()||state_.accepted!=state_.applied||issued_==std::numeric_limits<int>::max())return 0;busy_=true;return ++issued_;}
    void failed(){busy_=false;sync_=true;}
    bool receive(const Snapshot& s){
        if(!busy_||!s.valid()||(ready_&&(s.self!=state_.self||s.tick()<state_.tick()||s.accepted<state_.accepted||s.applied<state_.applied))){failed();return false;}
        state_=s;issued_=std::max(issued_,s.accepted);busy_=false;ready_=true;sync_=false;return true;
    }
};
}
