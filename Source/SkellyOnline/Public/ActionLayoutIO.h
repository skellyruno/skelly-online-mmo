#pragma once
#include "ActionDungeon.h"
#include <string_view>
namespace skelly::action {
// Bounded ASCII format, deliberately independent of Unreal and old campaign saves.
inline bool readLayout(std::string_view text,Layout& result){
    if(text.size()>20000)return false;
    std::size_t p=0;
    auto token=[&](){while(p<text.size()&&(text[p]==' '||text[p]=='\t'||text[p]=='\r'||text[p]=='\n'))++p;const auto b=p;while(p<text.size()&&text[p]!=' '&&text[p]!='\t'&&text[p]!='\r'&&text[p]!='\n')++p;return text.substr(b,p-b);};
    auto number=[&](int& n,int limit){const auto t=token();if(t.empty()||t.size()>6)return false;n=0;for(char c:t){if(c<'0'||c>'9')return false;n=n*10+(c-'0');if(n>limit)return false;}return true;};
    if(token()!="SKMAP1")return false;
    Layout m;if(!number(m.width,maxSide)||!number(m.height,maxSide)||m.width<3||m.height<3||!number(m.guardianHP,100000)||m.guardianHP<1)return false;
    auto point=[&](Vec& v){return number(v.x,m.width-1)&&number(v.y,m.height-1);};
    if(!point(m.spawn)||!point(m.guardian))return false;
    for(auto& v:m.objectives)if(!point(v))return false;
    for(int y=0;y<m.height;++y){const auto row=token();if(row.size()!=std::size_t(m.width))return false;for(int x=0;x<m.width;++x){const char c=row[std::size_t(x)];if(c!='.'&&c!='#')return false;m.floor[std::size_t(y*maxSide+x)]=c=='.';}}
    if(!token().empty()||!m.valid())return false;
    result=m;return true;
}
}
