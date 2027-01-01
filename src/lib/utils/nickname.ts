// 닉네임 규칙: 한글(완성형)·영문·숫자만 2~10자. 특수문자·공백·자모(ㄱ, ㅏ)는 허용하지 않는다.
const NICKNAME_PATTERN = /^[가-힣a-zA-Z0-9]{2,10}$/

// 글자를 조합하는 동안 잠깐 나타나는 자모(ㄱ·ㅏ, 천지인 자판의 ㆍ 등)와 공백은 특수문자로 보지 않는다.
const SPECIAL_CHARACTER_PATTERN = /[^가-힣\u1100-\u11ff\u3131-\u318ea-zA-Z0-9\s]/

export const NICKNAME_SPECIAL_CHARACTER_MESSAGE = '특수문자는 쓸 수 없어요'

export function hasSpecialCharacter(v: string): boolean {
  return SPECIAL_CHARACTER_PATTERN.test(v)
}

export function isValidNickname(v: string): boolean {
  return NICKNAME_PATTERN.test(v)
}
