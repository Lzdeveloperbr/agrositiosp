/** Link do WhatsApp para indicar o Aviário Pro a outro produtor, com o endereço atual do site. */
export function linkIndicarWhatsApp(origem: string) {
  const texto =
    "Estou usando o Aviário Pro para cuidar do meu lote de frango: lançamento do dia, " +
    `previsão de peso, silo ao vivo e o melhor dia de abate. Conheça: ${origem}/conheca`;
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}
