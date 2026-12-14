# Solitaire Poker

Play five stages against the dealer. At each stage, choose one or more cards still in the deck. Deal until you hit one of those cards and give the earlier draws to the dealer. An empty deck at the start of a stage is a loss. After stage five, the dealer draws up to seven cards if necessary, and ties go to the dealer.

The grid shows all 52 cards. Drawn cards are gray. Click individual cards, or drag from an unselected card to select several and from a selected card to deselect several. **Select all** and **Deselect all** apply to the available cards. Selected cards that are still in the deck carry over to the next stage.

## Play locally

Run this from the repository root and open [localhost:8000](http://localhost:8000).

```sh
python -m http.server 8000 --directory public
```

Run the game tests with Node.js 22 or later.

```sh
node --test
```

## Deploy on Render

Create a **Blueprint** in Render and connect this GitHub repository. Render reads [render.yaml](render.yaml), runs the tests, and publishes the `public` folder as a static site. [Render Blueprint setup](https://render.com/docs/infrastructure-as-code)
