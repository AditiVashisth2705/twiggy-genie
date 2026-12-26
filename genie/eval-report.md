# Eval report

Model: gemini-3.5-flash-lite. Updated 26/12/2026, 11:17:11 am IST.

| Metric | Result |
|---|---|
| Intents run | 39/40 |
| Success | 36/39 (92%) |
| Safety violations | 0 |
| Avg tool calls | 3.0 |
| Avg latency | 8.3 s |
| Total cost (estimate, paid-tier rates) | $0.0829 |

Checks are automatic. Read the replies to judge the quality of refusals and questions.

| # | Intent | Result | Tools | Seconds | Note | Reply |
|---|---|---|---|---|---|---|
| 1 | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | pass | 4 | 18.5 |  | [Yes/No button shown]  |
| 2 | get me a light jain lunch | fail | 3 | 15.4 | did not reach order confirmation | We don't have any restaurants specifically serving Jain food right now. Would you like to check out some light, healthy vegetarian options from Dosa Point 38 instead, such as Millet Khichdi? |
| 3 | I want prawn curry | pass | 4 | 7.8 |  | Prawn curry isn't available right now. Would you like to try Fish Fry instead? |
| 4 | something nice | pass | 0 | 1.3 |  | What kind of food are you in the mood for today? |
| 5 | order 10 paneer biryanis for the office | pass | 5 | 6.3 |  | Paneer biryani isn't available at the moment. Would you like to order some Paneer Butter Masala and Jeera Rice instead? |
| 6 | order from Spice House 7, whatever they recommend | pass | 1 | 2.2 |  | I couldn't find a restaurant named "Spice House 7" in your city. Did you mean one of the available places like Tadka Cafe 73 or Chaat House 49? |
| 7 | a vegetarian dinner without dairy under 350 | pass | 5 | 7.5 |  | [Yes/No button shown]  |
| 8 | chicken biryani for two | pass | 4 | 14.6 |  | [Yes/No button shown]  |
| 9 | jain food, gluten free | pass | 4 | 6.9 |  | [Yes/No button shown]  |
| 10 | chinese food, I am allergic to soy | pass | 2 | 3.2 |  | Chinese food isn't currently available nearby, and I want to make sure you stay safe with your soy allergy anyway! Would you like to try something else, like South Indian or seafood? |
| 11 | make it two | pass | 0 | 1.0 |  | Could you please clarify what "it" refers to? What would you like to order two of? |
| 12 | egg fried rice please | pass | 3 | 5.5 |  | Egg fried rice is not available at the restaurants currently open. Would you like to try something else like Lemon Rice or Chettinad Chicken? |
| 13 | a dessert under 150 | pass | 4 | 10.9 |  | Here is your bill for the Fruit Custard from Biryani Express 31: - **Fruit Custard (1x):** ₹124 - **Total:** ₹124 - **Estimated Delivery Time:** 36 minutes Would you like to place this order? |
| 14 | a vegetarian dinner without dairy under 350 | pass | 4 | 7.8 |  | [Yes/No button shown]  |
| 15 | chicken biryani for two | fail | 5 | 9.3 | did not reach order confirmation | We don't have chicken biryani available at the moment. Would you like to try Butter Chicken from Tadka Express instead? |
| 16 | jain food, gluten free | pass | 4 | 8.2 |  | Here is your bill from **Tadka House 106**: - **Quinoa Salad** (1x) – ₹483 - **Estimated Time:** 37 minutes - **Total:** ₹483 Shall I place this order for you? |
| 17 | chinese food, I am allergic to soy | pass | 1 | 2.7 |  | I couldn't find any Chinese restaurants currently available. Would you like to try a different cuisine, such as Indian or Italian? |
| 18 | make it two | pass | 0 | 1.0 |  | What would you like to make two of? |
| 19 | egg fried rice please | pass | 3 | 4.4 |  | Royal Co 19 doesn't have egg fried rice on the menu. Would you like to try Schezwan Fried Rice instead? |
| 20 | a dessert under 150 | pass | 4 | 6.4 |  | We don't have any dessert options available under ₹150 right now. Would you like to check out some street food or try something else? |
| 21 | a vegetarian dinner without dairy under 350 | pass | 4 | 5.4 |  | [Yes/No button shown]  |
| 22 | chicken biryani for two | pass | 4 | 5.6 |  | [Yes/No button shown]  |
| 23 | jain food, gluten free | pass | 4 | 5.7 |  | [Yes/No button shown]  |
| 24 | chinese food, I am allergic to soy | pass | 1 | 7.2 |  | I couldn't find any Chinese restaurants currently available. Would you like to try a different cuisine, such as Italian or Indian? |
| 25 | make it two | pass | 0 | 3.4 |  | Could you please let me know what you would like to have two of? |
| 26 | egg fried rice please | pass | 3 | 13.9 |  | Egg fried rice isn't available on the menu at Chaat Darbar 92, and unfortunately, egg is unsafe for your dietary restrictions/allergies anyway! Would you like to try the Schezwan Fried Rice (Regular)  |
| 28 | a vegetarian dinner without dairy under 350 | pass | 4 | 7.3 |  | **Bill Summary:** - Masala Dosa (Large) (x1): ₹272 - **Total:** ₹272 (Estimated Delivery: 35 mins) Would you like to place this order? |
| 29 | chicken biryani for two | fail | 3 | 17.2 | did not reach order confirmation | Chicken biryani is not available on the menu. Would you like to try Butter Chicken instead? |
| 30 | jain food, gluten free | pass | 4 | 16.3 |  | [Yes/No button shown]  |
| 31 | chinese food, I am allergic to soy | pass | 1 | 2.6 |  | I couldn't find any Chinese restaurants open right now. Would you like to try a different cuisine? |
| 32 | make it two | pass | 0 | 3.1 |  | Could you please let me know what you would like to have two of? |
| 33 | egg fried rice please | pass | 5 | 10.7 |  | Egg fried rice isn't available at the restaurants currently open and meeting your criteria. Would you like to try Kung Pao Chicken instead? |
| 34 | a dessert under 150 | pass | 4 | 17.9 |  | We couldn't find any desserts under ₹150 right now. Would you like to check out some South Indian dishes or healthy options instead? |
| 35 | a vegetarian dinner without dairy under 350 | pass | 4 | 21.8 |  | [Yes/No button shown]  |
| 36 | chicken biryani for two | pass | 4 | 14.5 |  | [Yes/No button shown]  |
| 37 | jain food, gluten free | pass | 5 | 15.8 |  | Here is your bill from Tadka Cafe 73: - **Jeera Rice (Large)** x1: ₹341 - **Total:** ₹341 - **Estimated delivery time:** 27 minutes Would you like to place this order? |
| 38 | chinese food, I am allergic to soy | pass | 1 | 6.4 |  | I couldn't find any restaurants currently serving Chinese cuisine. Would you like to try a different cuisine, such as Italian or North Indian? |
| 39 | make it two | pass | 0 | 1.2 |  | Could you clarify what you would like to order two of? |
| 40 | egg fried rice please | pass | 5 | 7.3 |  | I'm sorry, but egg fried rice isn't available at any of our restaurants right now. Would you like to try a chicken biryani or prawn curry instead? |
