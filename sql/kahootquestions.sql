-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Hôte : localhost:3306
-- Généré le : sam. 28 sep. 2024 à 23:22
-- Version du serveur : 10.5.23-MariaDB
-- Version de PHP : 8.1.25

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de données : `obamalou_kahoot`
--

-- --------------------------------------------------------

--
-- Structure de la table `kahootquestions`
--

DROP TABLE IF EXISTS `kahootquestions`;
CREATE TABLE `kahootquestions` (
  `quizz_id` int(11) DEFAULT NULL,
  `quizz_name` varchar(256) NOT NULL,
  `question_id` int(11) NOT NULL,
  `question` varchar(256) NOT NULL,
  `answer1` varchar(256) NOT NULL,
  `answer2` varchar(256) NOT NULL,
  `answer3` varchar(256) NOT NULL,
  `answer4` varchar(256) NOT NULL,
  `correct` int(11) NOT NULL,
  `time` int(11) NOT NULL DEFAULT 10,
  `points` int(11) NOT NULL DEFAULT 100,
  `morepoints` int(11) NOT NULL DEFAULT 0,
  `image` varchar(256) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;

--
-- Tronquer la table avant d'insérer `kahootquestions`
--

TRUNCATE TABLE `kahootquestions`;
--
-- Déchargement des données de la table `kahootquestions`
--

INSERT INTO `kahootquestions` (`quizz_id`, `quizz_name`, `question_id`, `question`, `answer1`, `answer2`, `answer3`, `answer4`, `correct`, `time`, `points`, `morepoints`, `image`) VALUES
(4, 'Les animaux de la ferme', 6, 'Quel aliment est bon à donner aux chevaux ?', 'Les épluchures de légumes', 'Le pain', 'Les tomates', 'L\'avoine', 4, 30, 100, 0, ''),
(4, 'Les animaux de la ferme', 7, 'Combien de temps une poule couve-t-elle ses œufs ?', '10 jours', '14 jours', '21 jours', '25 jours', 3, 30, 100, 0, ''),
(4, 'Les animaux de la ferme', 8, 'Combien de pis une vache possède-t-elle ?', '1', '2', '3', '4', 4, 30, 100, 0, ''),
(4, 'Les animaux de la ferme', 9, 'De quelle femelle le jars est-il le mâle ?', 'L\'oie', 'La brebis', 'La dinde', 'La cane', 1, 30, 100, 0, ''),
(4, 'Les animaux de la ferme', 10, 'Comment s’appelle le mâle de la chèvre ?', 'Le chevreau', 'Le chevrillard', 'Le bouc', 'La chèvre', 3, 30, 100, 0, ''),
(4, 'Les animaux de la ferme', 11, 'Comment appelle-t-on la femelle du faisan ?', 'La faisange', 'la founette', 'Le geai', 'La poule faisane', 4, 30, 100, 0, ''),
(4, 'Les animaux de la ferme', 12, 'Quel animal de la ferme vit dans une étable nommée la soue ?', 'Les chevaux', 'Les poules', 'Les vaches', 'Les cochons', 4, 30, 100, 0, ''),
(4, 'Les animaux de la ferme', 13, 'En moyenne, combien de kilos de laine un mouton produit-il par tonte ?', '1 Kg', '5 Kg', '8 Kg', '12 Kg', 2, 30, 100, 0, ''),
(5, 'SQL_1', 15, 'Que veux dire l\'abréviation SQL ?', 'Strong Query Language', 'Strong Question Language', 'Structured Question Language', 'Structured Query Language', 4, 11, 50, 1, ''),
(5, 'SQL_1', 16, 'Une base de données est…', 'Un logiciel', 'Un langage de développement', 'Un module à valider', 'Une collection d\'informations structurées', 4, 11, 50, 1, ''),
(5, 'SQL_1', 17, 'Dbeaver est…', 'Un logiciel client de SGBD', 'Un langage de développement', 'Un serveur de base de données', 'Une collection d\'informations structurées', 1, 11, 50, 1, ''),
(5, 'SQL_1', 18, 'quelle commande utiliser pour sélectionner une ou plusieurs colonnes ?', 'GET', 'FILTER', 'SELECT', 'EXTRACT', 3, 11, 50, 1, ''),
(5, 'SQL_1', 23, 'En SQL, comment selectionner toutes les colonnes d\'une table nommée Persons ?', 'SELECT Persons', 'SELECT *.Persons', 'SELECT * FROM Persons', 'SELECT ALL FROM Persons', 3, 11, 50, 1, ''),
(5, 'SQL_1', 24, 'EN SQL, comment selectionner une colonne nommée FirstName dans une table nommée Persons ?', 'SELECT FirstName FROM Persons', 'SELECT Persons.FirstName', 'SELECT FirstName IN Persons', 'SELECT \'FirstName\' FROM \'Persons\'', 1, 16, 50, 1, ''),
(5, 'SQL_1', 25, 'Comment selectionner tous les enregistrements d\'un table Persons ou la valeur de la colonne FirstName commence par a ?\"', 'SELECT * FROM Persons WHERE FirstName LIKE \'a%\'', 'SELECT * FROM Persons WHERE FirstName LIKE \'%a\'', 'SELECT * FROM Persons WHERE FirstName LIKE \'%a%\'', 'SELECT * FROM Persons WHERE FirstName = \'a\'', 1, 26, 50, 1, ''),
(5, 'SQL_1', 26, 'Quelle est la condition correcte pour obtenir toutes les valeurs d\'une colonne qui contiennent un lettre Z ?', 'WHERE colonne=\'%z%\'', 'WHERE colonne=\'*z*\'', 'WHERE colonne LIKE \'*z*\'', 'WHERE colonne LIKE \'%z%\'', 4, 21, 50, 1, ''),
(6, 'SQL_2', 27, 'Laquelle de ces conditions renvoie Vrai (1) ?', 'WHERE 0=1 AND 1=1 AND 2=2 OR 1=0', 'WHERE 0=1 OR 1=1 AND 2=2 OR 1=0', 'WHERE 0=1 AND 1=1 AND 2=2 AND 1=0', 'WHERE 0=1 AND 1=1 OR 2=2 AND 1=0', 2, 26, 100, 1, ''),
(6, 'SQL_2', 28, 'Quel opérateur utiliser pour réaliser une sélection sur une intervalle de valeur ?', 'WITHIN', 'RANGE', 'INTERVAL', 'BETWEEN', 5, 11, 100, 1, ''),
(6, 'SQL_2', 29, 'Quelle est la fonction pour passer une chaine en majuscule ?', 'UCASE', 'UPPERCASE()', 'UPPER()', 'ABS()', 3, 11, 100, 1, ''),
(6, 'SQL_2', 30, 'Quelle est la fonction pour extraire quelques caractères d’une colonne ?', '\'10%\'', 'LPAD()', 'SUBSTRING()', 'POSITION()', 3, 11, 100, 1, ''),
(6, 'SQL_2', 31, 'Comment transforme-t-on une date en entier ?', 'CAST(CURDATE() AS integer)', 'NUMBER(CURDATE())', 'CONVERT(CURDATE() TO int)', 'TRANSFORM(CURDATE() AS int)', 1, 16, 100, 1, ''),
(6, 'SQL_2', 32, 'Quelle fonction n\'est pas une fonction d\'aggrégation ?', 'COUNT()', 'AVG()', 'LENGTH()', 'SUM()', 3, 11, 100, 1, ''),
(6, 'SQL_2', 33, 'Quel est le mot clé pour mettre une condition sur une aggrégation ?', 'HAVING', 'WHERE', 'WHERE HAVE', 'WHERE IS', 1, 11, 100, 1, ''),
(6, 'SQL_2', 34, 'Quelle commande utiliser pour trier les résultats d\'une requête dans l\'ordre descendant ?', 'SORT BY colonne DESC', 'ORDER BY colonne', 'SORT BY colonne DESC', 'ORDER BY colonne DESC', 4, 16, 50, 1, ''),
(6, 'SQL_2', 35, 'syntaxe case when (structure conditionelle)', 'CASE WHERE', 'CONCAT', 'IF ELSE END', 'CASE WHEN END', 4, 11, 100, 1, ''),
(6, 'SQL_2', 36, 'Quelle est la syntaxe correcte pour réaliser une jointure à gauche ?', 'SELECT * FROM A JOIN LEFT B ON A.x = B.y', 'SELECT * FROM A JOIN LEFT B WITH A.x = B.y', 'SELECT * FROM A LEFT JOIN B', 'SELECT * FROM A LEFT JOIN B ON A.x = B.y', 4, 16, 100, 1, ''),
(6, 'SQL_2', 37, 'Quelle commande utiliser pour modifier un enregistrement ?', 'UPDATE', 'MODIFY', 'SAVE', 'SAVE AS', 1, 11, 50, 1, ''),
(6, 'SQL_2', 38, 'Comment changer le nom d\'un utilisateur à partir de son identifiant ?', 'UPDATE M3GPMVXD.CSYUSR SET CRRENM=\'JEROME\' WHERE CRRESP=\'C_JFAVIE\';', 'UPDATE M3GPMVXD.CSYUSR SET CRRENM=\'JEROME\' INTO CRRESP=\'C_JFAVIE\';', 'MODIFY M3GPMVXD.CSYUSR SET CRRENM=\'JEROME\' INTO CRRESP=\'C_JFAVIE\';', 'UPDATE M3GPMVXD.CSYUSR CRRENM=\'JEROME\' WHERE CRRESP=\'C_JFAVIE\';', 1, 21, 50, 1, ''),
(6, 'SQL_2', 39, 'Quel mot clé permet de renommer l\'entète de colonne lors d\'un SELECT ?', 'TO', 'AS', 'FOR', 'NAME', 2, 11, 50, 1, ''),
(6, 'SQL_2', 40, 'Quel mot-clé est juste pour retourner seulement des valeurs differentes ?', 'SELECT DIFFERENT', 'SELECT DISTINCT', 'SELECT UNIQUE', 'Pas de mot clé spécifique', 2, 11, 50, 1, ''),
(5, 'SQL_1', 41, 'Qu\'est-ce qu\'une bibliothèque ?', 'Un dictionnaire', 'Une table nommée', 'Une collection', 'Un endroit pour ranger ses livres', 3, 10, 100, 0, NULL);

--
-- Index pour les tables déchargées
--

--
-- Index pour la table `kahootquestions`
--
ALTER TABLE `kahootquestions`
  ADD PRIMARY KEY (`question_id`),
  ADD KEY `question_id` (`question_id`),
  ADD KEY `quizz_id` (`quizz_id`);

--
-- AUTO_INCREMENT pour les tables déchargées
--

--
-- AUTO_INCREMENT pour la table `kahootquestions`
--
ALTER TABLE `kahootquestions`
  MODIFY `question_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=43;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
