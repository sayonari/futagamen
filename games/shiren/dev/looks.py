# 正体の分からない物の見た目の名前 → 英語（D＝data.js，en＝辞書）
A = "Red Blue Yellow Green White Black Purple Brown Grey Aqua Lime Tan Piebald Red-white Flesh Crimson Rainbow Colourless Sky Vermilion Navy Earth Autumn Teal Violet Magenta Iridescent Umber Scarlet Russet Gold-rose Ochre Pale-green Cream Lilac Beige Buff Lemon Rose Blush Peach Coral Ultramarine Golden Pink Orange".split()
B = "Rat Ox Tiger Rabbit Dragon Snake Horse Sheep Monkey Rooster Dog Boar Cat Deer Frog Lizard Elephant Giraffe Turtle Crane Warbler Bear Sparrow Hippo Lion Rhino Condor Hawk Dove Crow Eagle White-eye Koala Ostrich Fox Raccoon Weasel Crocodile".split()
S = "Cherry Plum Pine Bamboo Cedar Willow Chestnut Stone Bone Fang Paulownia Lead Iron Copper Tin Gold Silver Bronze Cypress Oak Maple Zelkova Red-leaf".split()
C = "Diamond Pearl Ruby Sapphire Coral Turquoise Emerald Amethyst Opal Jade Amber Topaz Agate Zirconia Garnet Cattleya Lapis Aquamarine Moonstone Tiger's-eye Bloodstone Malachite Cat's-eye Crystal Glass Platinum Tourmaline".split()
P = "Thin Round Square Triangular Fat Star Egg Shallow Deep Half-moon Crescent Tilted Warped Pinched Gourd Bumpy Diamond-shaped Daruma".split()
for i, v in enumerate(D["look"]):
    en[v] = A[i] + " herb" if i < 46 else B[i - 46] + " scroll" if i < 84 else S[i - 84] + " staff" if i < 107 else C[i - 107] + " bracelet" if i < 134 else P[i - 134] + " pot"
