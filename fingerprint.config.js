/**
 * Alternatif uygulama ikonları (assets/app-icons) yalnız plugins/withAppIcons.js
 * ile binary'ye girer; fingerprint onları kendiliğinden görmez. İkon eklemek ya
 * da değiştirmek yeni native build ister, runtime da değişmeli.
 * @type {import('expo/fingerprint').Config}
 */
module.exports = {
  extraSources: [{ type: 'dir', filePath: 'assets/app-icons', reasons: ['bluma-app-icons'] }],
};
