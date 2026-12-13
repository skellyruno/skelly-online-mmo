#pragma once
#ifdef __wasm__
#include <stdint.h>
namespace skelly::support {
using uint64_t = ::uint64_t;
template<class T, unsigned N> struct array {
    T values[N];
    T& operator[](unsigned i){return values[i];}
    const T& operator[](unsigned i)const{return values[i];}
    const T& at(unsigned i)const{if(i>=N)__builtin_trap();return values[i];}
    constexpr unsigned size()const{return N;}
    T* begin(){return values;} T* end(){return values+N;}
    void fill(T v){for(auto& x:values)x=v;}
};
template<class T> constexpr T min(T a,T b){return a<b?a:b;}
template<class T> constexpr T max(T a,T b){return a>b?a:b;}
template<class T> constexpr T clamp(T x,T a,T b){return min(max(x,a),b);}
inline int abs(int x){return x<0?-x:x;}
}
#else
#include <array>
#include <algorithm>
#include <cstdint>
#include <cstdlib>
namespace skelly { namespace support=std; }
#endif
