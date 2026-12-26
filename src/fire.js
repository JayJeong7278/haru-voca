// 친구 리그 서버의 주소. 비밀번호가 아니라 공개해도 되는 값이고, 권한은 server/firestore.rules가 지킨다. 비어 있으면 친구 리그가 보이지 않는다.
export const FIRE = { project: '', key: '', auth: 'https://identitytoolkit.googleapis.com', token: 'https://securetoken.googleapis.com', db: 'https://firestore.googleapis.com' };
