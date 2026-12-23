export const passwordContainsUsername = (password: string, username: string) => {
  return password
    .toLocaleLowerCase()
    .includes(username.toLocaleLowerCase());
};
