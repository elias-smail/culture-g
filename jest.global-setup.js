/**
 * Fixe le fuseau horaire des tests sur Europe/Paris, quel que soit l'ordi
 * (ton PC Windows, la CI GitHub qui tourne en UTC...).
 *
 * Sans ça, les tests sur la date locale donneraient des résultats différents
 * selon la machine. Paris est un bon choix : 1 h d'avance sur UTC en hiver,
 * 2 h en été, donc on peut tester le piège « minuit-1h » et les changements
 * d'heure. Jest lance ce fichier avant de démarrer les processus de test,
 * qui héritent de la variable TZ.
 */
module.exports = async () => {
  process.env.TZ = 'Europe/Paris';
};
