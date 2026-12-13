#pragma once
// Original fixed-step action encounter. Separate from the versioned campaign/save protocol.
// Units: centimetres; tick: 50 ms. Server/host owns time, collision, damage and rewards.
#include <algorithm>
#include <array>
#include <cstdint>
#include <cstdlib>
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
inline Vec centre(Vec p){return {p.x*cell,p.y*cell};}
inline int index(int x){return (x+cell/2)/cell;}
struct Input {int x=0,y=0;bool strike=false,dodge=false,interact=false,waltz=false;};
struct Hero {Vec pos{};int hp=100,pulse=100;unsigned shards=0,cooldown=0,invulnerable=0,waltzReady=0;bool contributed=false;};
struct Boss {Vec pos{},warning{};int hp=0,maxHP=0,phase=1,warningPhase=1;unsigned telegraph=0,recovery=0;int target=-1;};
class Dungeon {
    Layout map_; std::array<Hero,2> heroes_{};Boss boss_{};unsigned count_=1;std::uint64_t ticks_=0;unsigned waltzCooldown_=0,waltzes_=0;bool victory_=false;
    bool clear(Vec p)const{
        if(p.x < -cell/2+radius || p.y < -cell/2+radius || p.x >= map_.width*cell-cell/2-radius || p.y >= map_.height*cell-cell/2-radius)return false;
        return map_.open(index(p.x-radius),index(p.y-radius))&&map_.open(index(p.x+radius),index(p.y-radius))&&map_.open(index(p.x-radius),index(p.y+radius))&&map_.open(index(p.x+radius),index(p.y+radius));
    }
    bool sight(Vec a,Vec b)const{const int n=std::max(std::abs(b.x-a.x),std::abs(b.y-a.y))/20+1;for(int i=0;i<=n;++i){Vec p{a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n};if(!map_.open(index(p.x),index(p.y)))return false;}return true;}
    void move(Vec& p,int x,int y){Vec next{p.x+x,p.y};if(clear(next))p=next;next={p.x,p.y+y};if(clear(next))p=next;}
    void damage(Hero& h,int amount){if(!h.invulnerable)h.hp=std::max(0,h.hp-amount);}
    bool ready(const Hero& h)const{return h.hp>0&&h.shards==7;}
    void hit(Hero& h,int d){h.contributed=true;boss_.hp=std::max(0,boss_.hp-d);if(!boss_.hp){victory_=true;boss_.telegraph=0;boss_.target=-1;}else boss_.phase=boss_.hp*3<=boss_.maxHP?3:boss_.hp*3<=boss_.maxHP*2?2:1;}
public:
    explicit Dungeon(unsigned players=1):Dungeon(defaultLayout(),players){}
    Dungeon(const Layout& m,unsigned players=1):map_(m.valid()?m:defaultLayout()),count_(std::clamp(players,1u,2u)){for(auto& h:heroes_)h.pos=centre(map_.spawn);boss_.pos=centre(map_.guardian);boss_.hp=boss_.maxHP=map_.guardianHP;}
    const Layout& layout()const{return map_;} const Hero& hero(unsigned i)const{return heroes_.at(i);}const Boss& boss()const{return boss_;} bool victory()const{return victory_;} unsigned waltzes()const{return waltzes_;}std::uint64_t ticks()const{return ticks_;}
    int reward(unsigned i)const{return i<count_&&victory_&&heroes_[i].contributed?1:0;}
    bool walkable(Vec p)const{return clear(p);}
    int warningRadius()const{return boss_.warningPhase==1?170:boss_.warningPhase==2?240:330;}
    bool defeated()const{for(unsigned i=0;i<count_;++i)if(heroes_[i].hp>0)return false;return true;}
    void step(const std::array<Input,2>& inputs){
        if(victory_||defeated())return;
        ++ticks_;if(waltzCooldown_)--waltzCooldown_;
        for(unsigned i=0;i<count_;++i){auto& h=heroes_[i];const auto& in=inputs[i];if(h.cooldown)--h.cooldown;if(h.invulnerable)--h.invulnerable;if(h.waltzReady)--h.waltzReady;if(!h.hp)continue;
            if(ticks_%5==0)h.pulse=std::min(100,h.pulse+2);
            int x=std::clamp(in.x,-1,1),y=std::clamp(in.y,-1,1);int speed=x&&y?11:16;
            if(in.dodge&&!h.invulnerable&&h.pulse>=10){h.pulse-=10;h.invulnerable=9;speed*=3;}
            move(h.pos,x*speed,y*speed);
            if(in.interact)for(unsigned j=0;j<3;++j)if(dist2(h.pos,centre(map_.objectives[j]))<=130*130)h.shards|=1u<<j;
            if(!ready(h)||victory_)continue;
            if(in.strike&&!h.cooldown&&h.pulse>=6&&dist2(h.pos,boss_.pos)<=420*420&&sight(h.pos,boss_.pos)){h.pulse-=6;h.cooldown=10;hit(h,24);}
            if(in.waltz&&count_==2&&h.pulse>=15&&!waltzCooldown_)h.waltzReady=20;
        }
        if(victory_)return;
        if(count_==2&&!waltzCooldown_&&ready(heroes_[0])&&ready(heroes_[1])&&heroes_[0].waltzReady&&heroes_[1].waltzReady&&heroes_[0].pulse>=15&&heroes_[1].pulse>=15&&dist2(heroes_[0].pos,heroes_[1].pos)<=600*600&&dist2(heroes_[0].pos,boss_.pos)<=650*650&&dist2(heroes_[1].pos,boss_.pos)<=650*650&&sight(heroes_[0].pos,boss_.pos)&&sight(heroes_[1].pos,boss_.pos)){
            for(auto& h:heroes_){h.waltzReady=0;h.pulse-=15;h.hp=std::min(100,h.hp+15);h.contributed=true;}++waltzes_;waltzCooldown_=120;hit(heroes_[0],55);if(victory_)return;
        }
        if(boss_.telegraph){if(--boss_.telegraph==0){const int r=warningRadius();for(unsigned i=0;i<count_;++i){auto& h=heroes_[i];if(ready(h)&&dist2(h.pos,boss_.warning)<=r*r&&sight(boss_.pos,h.pos))damage(h,14+boss_.warningPhase*5);}boss_.recovery=unsigned(22-boss_.phase*4);boss_.target=-1;}return;}
        if(boss_.recovery){--boss_.recovery;return;}
        std::int64_t best=1000*1000;int who=-1;for(unsigned i=0;i<count_;++i){const auto& h=heroes_[i];const auto d=dist2(h.pos,boss_.pos);if(ready(h)&&d<best&&sight(boss_.pos,h.pos)){best=d;who=int(i);}}
        if(who<0)return;
        const auto p=heroes_[std::size_t(who)].pos;
        if(best<=350*350){boss_.warning=p;boss_.warningPhase=boss_.phase;boss_.target=who;boss_.telegraph=unsigned(19-boss_.phase*3);return;}
        const int x=(p.x>boss_.pos.x)-(p.x<boss_.pos.x),y=(p.y>boss_.pos.y)-(p.y<boss_.pos.y);const int s=x&&y?5:7;move(boss_.pos,x*s,y*s);
    }
};
}
