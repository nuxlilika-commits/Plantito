export type UserAuthPlant = {
  id: string
  name: string
  src: string
}

/** Guest onboarding / auth header plant album. */
export const USER_AUTH_PLANTS: UserAuthPlant[] = [
  {
    id: "palm",
    name: "Palm",
    src: "/user-auth/landing-plant-palm.png",
  },
  {
    id: "pothos",
    name: "Pothos",
    src: "/user-auth/plant-pothos.png",
  },
  {
    id: "bush",
    name: "Bush",
    src: "/user-auth/plant-bush.png",
  },
  {
    id: "philodendron",
    name: "Philodendron",
    src: "/user-auth/plant-philodendron.png",
  },
]
