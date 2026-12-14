#pragma once
// Original fixed-step action encounter. Separate from the versioned campaign/save protocol.
// Units: centimetres; tick: 50 ms. Server/host owns time, collision, damage and rewards.
#if defined(__wasm__)
#include "ActionWasmStd.h"
#else
#include <algorithm>
#include <array>
#include <cstdint>
#include <cstdlib>
#endif
namespace skelly::action {
struct Vec { int x=0,y=0; };
constexpr int cell=200, radius=30, maxSide=64;
constexpr bool equal(Vec a,Vec b){return a.x==b.x&&a.y==b.y;}
inline std::int64_t dist2(Vec a,Vec b){const auto x=std::int64_t(a.x)-b.x,y=std::int64_t(a.y)-b.y;return x*x+y*y;}
struct Layout {
    int width=0,height=0; std::array<bool,maxSide*maxSide> floor{};
    Vec spawn{},guardian{};std::array<Vec,3> objectives{};int guardianHP=360;
    bool open(int x,int y)const{return x>=0&&y>=0&&x<width&&y<height&&x<maxSide&&y<maxSide&&floor[std::size_t(y*maxSide+x)];}
    bool valid()const{
        if(width<3||height<3||width>maxSide||height>maxSide||guardianHP<1||guardianHP>100000)return false;
        const std::array<Vec,5> markers{{spawn,guardian,objectives[0],objectives[1],objectives[2]}};
        for(std::size_t i=0;i<markers.size();++i){const auto p=markers[i];if(!open(p.x,p.y))return false;for(std::size_t j=0;j<i;++j)if(equal(p,markers[j]))return false;}
        std::array<bool,maxSide*maxSide> seen{};std::array<Vec,maxSide*maxSide> q{};std::size_t head=0,tail=0;
        auto add=[&](Vec p){if(open(p.x,p.y)){const auto k=std::size_t(p.y*maxSide+p.x);if(!seen[k]){seen[k]=true;q[tail++]=p;}}};
        add(spawn);while(head<tail){const auto p=q[head++];add({p.x+1,p.y});add({p.x-1,p.y});add({p.x,p.y+1});add({p.x,p.y-1});}
        std::size_t total=0;for(int y=0;y<height;++y)for(int x=0;x<width;++x)if(open(x,y))++total;
        return total==tail;
    }
};
inline Layout defaultLayout(){Layout m;m.width=25;m.height=19;m.spawn={3,9};m.guardian={20,9};m.objectives={{{5,3},{12,15},{18,3}}};for(int y=1;y<m.height-1;++y)for(int x=1;x<m.width-1;++x)m.floor[std::size_t(y*maxSide+x)]=!(x==11&&y>=5&&y<=13&&y!=9)&&!(x==16&&y>=3&&y<=6);return m;}
// Optional authored expedition; original campaign layout and protocol are unchanged.
inline Layout expeditionLayout(){
    Layout m;m.width=31;m.height=23;m.spawn={3,11};m.guardian={27,17};
    m.objectives={{{7,5},{15,17},{25,5}}};m.guardianHP=420;
    for(int y=1;y<m.height-1;++y)for(int x=1;x<m.width-1;++x){
        const bool partition=(x==10&&y!=10&&y!=11&&y!=12)||(x==20&&y!=10&&y!=11&&y!=12);
        const bool pillar=(x==5||x==14||x==24)&&(y==8||y==14);
        // Distinct chamber footprints: ruined alcoves, a chapel aisle, archive shelves.
        const bool ruin=x<=3&&y<=3;
        const bool chapel=(y==7||y==15)&&((x>=12&&x<=13)||(x>=17&&x<=18));
        const bool archive=(x==22||x==28)&&y>=3&&y<=7;
        m.floor[std::size_t(y*maxSide+x)]=!partition&&!pillar&&!ruin&&!chapel&&!archive;
    }return m;
}
// Optional connected wilderness: open roads, forest groves, three guarded shrines.
inline Layout wildernessLayout(){
    Layout m;m.width=43;m.height=33;m.spawn={3,16};m.guardian={37,16};
    m.objectives={{{10,6},{22,26},{34,6}}};m.guardianHP=540;
    for(int y=1;y<m.height-1;++y)for(int x=1;x<m.width-1;++x){
        const bool grove=(x%8>=3&&x%8<=5&&y%8>=2&&y%8<=4);
        const bool road=(y>=15&&y<=17)||(x>=9&&x<=11)||(x>=21&&x<=23)||(x>=33&&x<=35);
        m.floor[std::size_t(y*maxSide+x)]=!grove||road;
    }return m;
}
inline Vec centre(Vec p){return {p.x*cell,p.y*cell};}
inline int index(int x){return (x+cell/2)/cell;}
struct Input {int x=0,y=0;bool strike=false,dodge=false,interact=false,waltz=false;unsigned note=0;};
struct Hero {Vec pos{};int hp=100,pulse=100;unsigned shards=0,cooldown=0,invulnerable=0,waltzReady=0;bool contributed=false;unsigned resonance=100,phrase=0,phraseAge=0,artCooldown=0,lastArt=0,artsCast=0,artResult=0;};
struct Boss {Vec pos{},warning{};int hp=0,maxHP=0,phase=1,warningPhase=1;unsigned telegraph=0,recovery=0;int target=-1;};
enum class GuardState : unsigned { idle, chase, windup, recovery, returning, dead };
struct Guard {Vec pos{},home{},warning{};int hp=0,maxHP=0,damage=0,range=0,target=-1;unsigned timer=0;GuardState state=GuardState::idle;};
class Dungeon {
    Layout map_; std::array<Hero,2> heroes_{};Boss boss_{};unsigned count_=1;std::uint64_t ticks_=0;unsigned waltzCooldown_=0,waltzes_=0;bool victory_=false,expedition_=false,resonant_=false,wilderness_=false; std::array<Guard,3> guards_{};
    bool continuous_=false;
    std::array<unsigned,3> guardRest_{},guardCredit_{};
    std::array<unsigned,2> heroRest_{},bossClears_{};
    std::array<std::array<unsigned,3>,2> guardKills_{};
    unsigned bossRest_=0,bossCredit_=0,bossDeaths_=0;
    unsigned slot(const Hero& h)const{return unsigned(&h-&heroes_[0]);}
    int gearBonus(const Hero& h)const{
        if(!continuous_)return 0;
        const auto n=bossClears_[slot(h)];return n>=6?6:n>=3?4:n>=1?2:0;
    }
    void renewActors(){
        for(unsigned j=0;j<3;++j){
            auto& g=guards_[j];
            if(!g.hp&&guardRest_[j]&&!--guardRest_[j]){
                g.pos=g.home;g.hp=g.maxHP;g.warning={};g.state=GuardState::idle;g.timer=0;g.target=-1;guardCredit_[j]=0;
            }
        }
        for(unsigned i=0;i<count_;++i){
            auto& h=heroes_[i];
            if(!h.hp){
                if(!heroRest_[i])heroRest_[i]=200;
                else if(!--heroRest_[i]){
                    const unsigned shards=h.shards;
                    const bool contributed=h.contributed;
                    h=Hero{};h.pos=centre(map_.spawn);h.shards=shards;h.contributed=contributed;h.invulnerable=9;
                }
            }
        }
        if(victory_&&bossRest_&&!--bossRest_){
            boss_=Boss{};boss_.pos=centre(map_.guardian);boss_.hp=boss_.maxHP=map_.guardianHP;
            victory_=false;bossCredit_=0;waltzCooldown_=0;
            for(auto& h:heroes_){h.contributed=false;h.waltzReady=0;}
        }
    }
    bool clear(Vec p)const{
        if(p.x < -cell/2+radius || p.y < -cell/2+radius || p.x >= map_.width*cell-cell/2-radius || p.y >= map_.height*cell-cell/2-radius)return false;
        return map_.open(index(p.x-radius),index(p.y-radius))&&map_.open(index(p.x+radius),index(p.y-radius))&&map_.open(index(p.x-radius),index(p.y+radius))&&map_.open(index(p.x+radius),index(p.y+radius));
    }
    bool sight(Vec a,Vec b)const{const int n=std::max(std::abs(b.x-a.x),std::abs(b.y-a.y))/20+1;for(int i=0;i<=n;++i){Vec p{a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n};if(!map_.open(index(p.x),index(p.y)))return false;}return true;}
    void move(Vec& p,int x,int y){Vec next{p.x+x,p.y};if(clear(next))p=next;next={p.x,p.y+y};if(clear(next))p=next;}
    void damage(Hero& h,int amount){if(!h.invulnerable)h.hp=std::max(0,h.hp-amount);}
    // State machine adapted from SimonDev's MIT WorldAIClient (see THIRD_PARTY).
    // Use bounded grid navigation when line-of-sight is blocked, not client positions.
    Vec nextCell(Vec from,Vec to) const {
        const Vec a{index(from.x),index(from.y)},b{index(to.x),index(to.y)};
        if(equal(a,b)||!map_.open(a.x,a.y)||!map_.open(b.x,b.y))return to;
        std::array<int,maxSide*maxSide> prev{};prev.fill(-1);
        std::array<Vec,maxSide*maxSide> q{};std::size_t head=0,tail=0;
        auto key=[](Vec p){return p.y*maxSide+p.x;};
        q[tail++]=a;prev[std::size_t(key(a))]=key(a);
        constexpr std::array<Vec,4> dirs{{{1,0},{0,1},{-1,0},{0,-1}}};
        while(head<tail&&prev[std::size_t(key(b))]<0){const auto p=q[head++];for(auto d:dirs){Vec n{p.x+d.x,p.y+d.y};if(map_.open(n.x,n.y)&&prev[std::size_t(key(n))]<0){prev[std::size_t(key(n))]=key(p);q[tail++]=n;}}}
        int k=key(b);if(prev[std::size_t(k)]<0)return from;
        while(prev[std::size_t(k)]!=key(a))k=prev[std::size_t(k)];
        return centre({k%maxSide,k/maxSide});
    }
    void approach(Vec& p,Vec goal,int speed){
        const Vec target=sight(p,goal)?goal:nextCell(p,goal);
        const int dx=target.x-p.x,dy=target.y-p.y,step=dx&&dy?speed*7/10:speed;
        move(p,std::clamp(dx,-step,step),std::clamp(dy,-step,step));
    }
    void updateGuards(){
        if(!expedition_)return;
        for(auto& g:guards_){
            if(!g.hp)continue;
            if(g.state==GuardState::windup){if(g.timer&&--g.timer==0){
                for(unsigned i=0;i<count_;++i)if(heroes_[i].hp&&dist2(heroes_[i].pos,g.warning)<=std::int64_t(g.range)*g.range&&sight(g.pos,heroes_[i].pos))damage(heroes_[i],g.damage);
                g.state=GuardState::recovery;g.timer=20;g.target=-1;}continue;}
            if(g.state==GuardState::recovery){if(g.timer&&--g.timer==0)g.state=GuardState::idle;continue;}
            if(dist2(g.pos,g.home)>1200*1200)g.state=GuardState::returning;
            if(g.state==GuardState::returning){approach(g.pos,g.home,12);if(equal(g.pos,g.home))g.state=GuardState::idle;continue;}
            std::int64_t best=(g.state==GuardState::chase?1450*1450:850*850);int who=-1;
            for(unsigned i=0;i<count_;++i){const auto& h=heroes_[i];auto d=dist2(h.pos,g.pos);if(h.hp&&d<best&&dist2(h.pos,g.home)<=1200*1200){best=d;who=int(i);}}
            if(who<0){g.target=-1;
                if(wilderness_){
                    const unsigned phase=unsigned((ticks_/100+std::size_t(&g-&guards_[0]))%4);
                    constexpr std::array<Vec,4> offsets{{{0,0},{0,1},{0,2},{0,1}}};
                    const auto o=offsets[phase];const Vec goal{g.home.x+o.x*cell,g.home.y+o.y*cell};
                    g.state=GuardState::idle;if(clear(goal))approach(g.pos,goal,5);
                }else if(!equal(g.pos,g.home)){g.state=GuardState::returning;}else g.state=GuardState::idle;continue;}
            const auto target=heroes_[std::size_t(who)].pos;g.target=who;
            if(best<=std::int64_t(g.range)*g.range&&sight(g.pos,target)){g.state=GuardState::windup;g.warning=target;g.timer=14;continue;}
            g.state=GuardState::chase;approach(g.pos,target,8);
        }
    }
    bool strikeGuard(Hero& h){
        if(!expedition_)return false;
        std::int64_t best=420*420+1;int target=-1;
        for(unsigned j=0;j<guards_.size();++j){const auto& g=guards_[j];auto d=dist2(h.pos,g.pos);if(g.hp&&d<best&&sight(h.pos,g.pos)){best=d;target=int(j);}}
        if(target<0)return false;
        auto& g=guards_[std::size_t(target)];g.hp=std::max(0,g.hp-24-gearBonus(h));h.pulse-=6;h.cooldown=10;
        if(continuous_)guardCredit_[std::size_t(target)]|=1u<<slot(h);else h.contributed=true;
        if(!g.hp){
            g.state=GuardState::dead;g.timer=0;g.target=-1;
            if(continuous_){
                const auto j=std::size_t(target);guardRest_[j]=600+unsigned(j)*200;
                for(unsigned i=0;i<count_;++i)if(guardCredit_[j]&(1u<<i))++guardKills_[i][j];
            }
        }return true;
    }
    // Three-note arts are optional and only enabled in the new local expedition.
    // No changes to legacy network input, saved characters, or basic strike balance.
    void note(Hero& h,unsigned n){
        if(!resonant_||n<1||n>4)return;
        h.artResult=0;
        unsigned phrase=h.phrase*10+n;
        const auto prefix=[](unsigned p){return p==1||p==12||p==2||p==23||p==3||p==31;};
        unsigned art=phrase==123?1u:phrase==232?2u:phrase==314?3u:0u;
        if(!art){h.phrase=prefix(phrase)?phrase:prefix(n)?n:0;h.phraseAge=h.phrase?60u:0u;return;}
        h.phrase=0;h.phraseAge=0;
        const unsigned cost=art==1?20u:art==2?25u:30u;
        if((art==2&&!(h.shards&1))||(art==3&&(h.shards&3)!=3)){h.artResult=2;return;}
        if(h.artCooldown||h.resonance<cost){h.artResult=3;return;}
        if(art==1){
            std::int64_t best=550*550+1;int target=-1;
            for(unsigned j=0;j<guards_.size();++j){const auto& g=guards_[j];const auto d=dist2(h.pos,g.pos);if(g.hp&&d<best&&sight(h.pos,g.pos)){best=d;target=int(j);}}
            if(target>=0){auto& g=guards_[std::size_t(target)];g.hp=std::max(0,g.hp-36);h.contributed=true;if(!g.hp){g.state=GuardState::dead;g.timer=0;g.target=-1;}}
            else if(ready(h)&&dist2(h.pos,boss_.pos)<=550*550&&sight(h.pos,boss_.pos))hit(h,36);
            else {h.artResult=4;return;}
        }else if(art==2)h.invulnerable=std::max(h.invulnerable,20u);
        else h.hp=std::min(100,h.hp+22);
        h.resonance-=cost;h.artCooldown=art==1?30u:60u;h.lastArt=art;++h.artsCast;h.artResult=1;
    }
    bool ready(const Hero& h)const{return h.hp>0&&h.shards==7;}
    void hit(Hero& h,int d){
        h.contributed=true;if(continuous_)bossCredit_|=1u<<slot(h);
        boss_.hp=std::max(0,boss_.hp-d);
        if(!boss_.hp){
            victory_=true;boss_.telegraph=0;boss_.target=-1;
            if(continuous_){bossRest_=1200;++bossDeaths_;for(unsigned i=0;i<count_;++i)if(bossCredit_&(1u<<i))++bossClears_[i];}
        }else boss_.phase=boss_.hp*3<=boss_.maxHP?3:boss_.hp*3<=boss_.maxHP*2?2:1;
    }
public:
    explicit Dungeon(unsigned players=1):Dungeon(defaultLayout(),players){}
    Dungeon(const Layout& m,unsigned players=1,bool expedition=false,bool resonant=false,bool wilderness=false,bool continuous=false):map_(m.valid()?m:defaultLayout()),count_(std::clamp(players,1u,2u)),expedition_(expedition),resonant_(expedition&&resonant),wilderness_(expedition&&wilderness),continuous_(expedition&&wilderness&&continuous&&!resonant){for(auto& h:heroes_)h.pos=centre(map_.spawn);boss_.pos=centre(map_.guardian);boss_.hp=boss_.maxHP=map_.guardianHP;
        if(expedition_)for(unsigned j=0;j<guards_.size();++j){auto& g=guards_[j];g.home=g.pos=centre(map_.objectives[j]);g.hp=g.maxHP=72+int(j)*24;g.damage=10+int(j)*3;g.range=160+int(j)*45;}
    }
    bool continuous()const{return continuous_;}
    unsigned guardRest(unsigned j)const{return guardRest_.at(j);}
    unsigned heroRest(unsigned i)const{return heroRest_.at(i);}
    unsigned bossRest()const{return bossRest_;}
    unsigned bossDeaths()const{return bossDeaths_;}
    unsigned bossClears(unsigned i)const{return bossClears_.at(i);}
    unsigned guardKills(unsigned i,unsigned j)const{return guardKills_.at(i).at(j);}
    int attackBonus(unsigned i)const{return gearBonus(heroes_.at(i));}
    unsigned players()const{return count_;}bool expedition()const{return expedition_;}bool resonant()const{return resonant_;}const std::array<Guard,3>& guards()const{return guards_;}
    unsigned guardsDefeated()const{unsigned n=0;if(expedition_)for(const auto& g:guards_)if(!g.hp)++n;return n;}
    const Layout& layout()const{return map_;} const Hero& hero(unsigned i)const{return heroes_.at(i);}const Boss& boss()const{return boss_;} bool victory()const{return victory_;} unsigned waltzes()const{return waltzes_;}std::uint64_t ticks()const{return ticks_;}
    int reward(unsigned i)const{return i<count_&&victory_&&heroes_[i].contributed?1:0;}
    bool walkable(Vec p)const{return clear(p);}
    int warningRadius()const{return boss_.warningPhase==1?170:boss_.warningPhase==2?240:330;}
    bool defeated()const{for(unsigned i=0;i<count_;++i)if(heroes_[i].hp>0)return false;return true;}
    void step(const std::array<Input,2>& inputs){
        if(!continuous_&&(victory_||defeated()))return;
        if(continuous_)renewActors();
        ++ticks_;if(waltzCooldown_)--waltzCooldown_;
        for(unsigned i=0;i<count_;++i){auto& h=heroes_[i];const auto& in=inputs[i];if(h.cooldown)--h.cooldown;if(h.invulnerable)--h.invulnerable;if(h.waltzReady)--h.waltzReady;if(!h.hp)continue;
            if(ticks_%5==0)h.pulse=std::min(100,h.pulse+2);
            if(resonant_){if(h.artCooldown)--h.artCooldown;if(h.phraseAge&&!--h.phraseAge)h.phrase=0;if(ticks_%5==0)h.resonance=std::min(100u,h.resonance+1);}

            int x=std::clamp(in.x,-1,1),y=std::clamp(in.y,-1,1);int speed=x&&y?11:16;
            if(in.dodge&&!h.invulnerable&&h.pulse>=10){h.pulse-=10;h.invulnerable=9;speed*=3;}
            move(h.pos,x*speed,y*speed);
            if(in.interact){
                if(expedition_&&dist2(h.pos,centre(map_.spawn))<=130*130){h.hp=100;h.pulse=100;if(resonant_)h.resonance=100;}
                for(unsigned j=0;j<3;++j)if((!expedition_||!guards_[j].hp)&&(!resonant_||(h.shards&((1u<<j)-1u))==((1u<<j)-1u))&&dist2(h.pos,centre(map_.objectives[j]))<=130*130)h.shards|=1u<<j;
            }
            if(resonant_&&in.note){note(h,in.note);if(victory_)break;}
            if(in.strike&&!h.cooldown&&h.pulse>=6&&strikeGuard(h))continue;
            if(!ready(h)||victory_)continue;
            if(in.strike&&!h.cooldown&&h.pulse>=6&&dist2(h.pos,boss_.pos)<=420*420&&sight(h.pos,boss_.pos)){h.pulse-=6;h.cooldown=10;hit(h,24+gearBonus(h));}
            if(in.waltz&&count_==2&&h.pulse>=15&&!waltzCooldown_)h.waltzReady=20;
        }
        if(victory_&&!continuous_)return;
        updateGuards();
        if(victory_)return;
        if(count_==2&&!waltzCooldown_&&ready(heroes_[0])&&ready(heroes_[1])&&heroes_[0].waltzReady&&heroes_[1].waltzReady&&heroes_[0].pulse>=15&&heroes_[1].pulse>=15&&dist2(heroes_[0].pos,heroes_[1].pos)<=600*600&&dist2(heroes_[0].pos,boss_.pos)<=650*650&&dist2(heroes_[1].pos,boss_.pos)<=650*650&&sight(heroes_[0].pos,boss_.pos)&&sight(heroes_[1].pos,boss_.pos)){
            for(auto& h:heroes_){h.waltzReady=0;h.pulse-=15;h.hp=std::min(100,h.hp+15);h.contributed=true;}++waltzes_;waltzCooldown_=120;if(continuous_)bossCredit_|=3u;hit(heroes_[0],55);if(victory_)return;
        }
        if(boss_.telegraph){if(--boss_.telegraph==0){const int r=warningRadius();for(unsigned i=0;i<count_;++i){auto& h=heroes_[i];if(ready(h)&&dist2(h.pos,boss_.warning)<=r*r&&sight(boss_.pos,h.pos))damage(h,14+boss_.warningPhase*5);}boss_.recovery=unsigned(22-boss_.phase*4);boss_.target=-1;}return;}
        if(boss_.recovery){--boss_.recovery;return;}
        std::int64_t best=1000*1000;int who=-1;for(unsigned i=0;i<count_;++i){const auto& h=heroes_[i];const auto d=dist2(h.pos,boss_.pos);if(ready(h)&&d<best&&sight(boss_.pos,h.pos)){best=d;who=int(i);}}
        if(who<0){
            if(wilderness_){
                const auto home=centre(map_.guardian);const int offsets[4]={0,2,0,-2};
                const Vec patrol{home.x+offsets[(ticks_/140)%4]*cell,home.y};
                if(clear(patrol))approach(boss_.pos,patrol,5);
            }return;
        }
        const auto p=heroes_[std::size_t(who)].pos;
        if(best<=350*350){boss_.warning=p;boss_.warningPhase=boss_.phase;boss_.target=who;boss_.telegraph=unsigned(19-boss_.phase*3);return;}
        const int x=(p.x>boss_.pos.x)-(p.x<boss_.pos.x),y=(p.y>boss_.pos.y)-(p.y<boss_.pos.y);const int s=x&&y?5:7;move(boss_.pos,x*s,y*s);
    }
};
}
