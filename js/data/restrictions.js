/**
 * Optional round restrictions: each one forbids a category of questions to the Judge.
 */
export const RESTRICTIONS = Object.freeze([
    { name: 'Come si usa', rule: 'Non è possibile fare domande su come si usa', example: 'Ad esempio: Puoi suonarlo? Puoi cavalcarlo?' },
    { name: 'Materiale', rule: 'Non è possibile fare domande sulla composizione', example: 'Ad esempio: Si fabbrica dagli alberi? È morbido?' },
    { name: 'Aspetto', rule: "Non è possibile fare domande sull'aspetto", example: 'Ad esempio: Si vede? È bianco?' },
    { name: 'Numeri', rule: 'Non è possibile fare domande che contengono numeri', example: 'Ad esempio: Una persona può farlo? È vecchio di 100 anni?' },
    { name: 'Giudice', rule: 'Non è possibile fare domande che riguardano il Giudice', example: "Ad esempio: Lo possiedi? L'hai mai visto?" }
].map(Object.freeze));
