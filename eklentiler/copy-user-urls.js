// @description Kişiye sağ tıklayınca profil linkini kopyalar (CopyUserURLs)
// @version 1.0.0
// @author castdrian, Krypton
// @permissions discord
(() => {
  phoenix.ui.addMenuAction?.({
    target: "user",
    label: "Profil linkini kopyala",
    onPress({ id }) {
      phoenix.ui.copy(`<https://discord.com/users/${id}>`);
      phoenix.ui.toast("Profil linki kopyalandı");
    },
  });
})();
