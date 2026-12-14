#pragma once
// Minimal, isolated freestanding subset for the offline WASM presentation build.
// Native and Unreal builds use their normal C++ standard library.
#if !defined(__wasm__)
#error ActionWasmStd is only for the freestanding WASM target
#endif
namespace std {
using size_t=__SIZE_TYPE__;
using uint8_t=__UINT8_TYPE__;
using uint16_t=__UINT16_TYPE__;
using int32_t=__INT32_TYPE__;
using uint64_t=__UINT64_TYPE__;
using int64_t=__INT64_TYPE__;
template<class T,size_t N> struct array {
    T values[N];
    constexpr T& operator[](size_t i){return values[i];}
    constexpr const T& operator[](size_t i)const{return values[i];}
    constexpr T& at(size_t i){if(i>=N)__builtin_trap();return values[i];}
    constexpr const T& at(size_t i)const{if(i>=N)__builtin_trap();return values[i];}
    constexpr size_t size()const{return N;}
    constexpr T* begin(){return values;} constexpr T* end(){return values+N;}
    constexpr const T* begin()const{return values;} constexpr const T* end()const{return values+N;}
    constexpr void fill(const T& v){for(auto& x:values)x=v;}
};
template<class T> constexpr const T& min(const T& a,const T& b){return b<a?b:a;}
template<class T> constexpr const T& max(const T& a,const T& b){return a<b?b:a;}
template<class T> constexpr const T& clamp(const T& v,const T& a,const T& b){return v<a?a:b<v?b:v;}
constexpr int abs(int v){return v<0?-v:v;}
}
